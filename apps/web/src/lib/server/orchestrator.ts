import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { PrivateKey, PublicKey, ScheduleId, ScheduleSignTransaction } from "@hashgraph/sdk";
import { readRelayVerdict } from "@dissent/shared/bloxchain";
import { checkDrift, countSignatures, ownerLeaf, parseMirrorKey, publishStatus, createSchedule, deleteSchedule, buildMove, forProposal, getAccount, getSchedule, getToken, getTransactionAt, hasRugKeys, postMessage, readJuror, readTopic, readVaultRules } from "@dissent/shared/chain";
import { readPool } from "@dissent/shared/juror";
import { MAX_PRICE_IMPACT } from "@dissent/shared/constants";
import { executions, getDb, proposals, vaults } from "@dissent/shared/db";
import { proposalSchema } from "@dissent/shared";
import { env, operator, pettyOperator } from "./hedera";
import { pokeAll } from "./jurors";

export const proposalInput = z.object({
  vaultName: z.string().optional(),
  action: z.enum(["swap", "transfer"]),
  tokenIn: z.string().regex(/^0\.0\.\d+$/),
  tokenOut: z.string().regex(/^0\.0\.\d+$/).optional(),
  amount: z.string().regex(/^\d+(\.\d+)?$/),
  recipient: z.string().regex(/^0\.0\.\d+$/).optional(),
  minOut: z.string().regex(/^\d+(\.\d+)?$/).optional(),
  structuredClaim: z.record(z.string(), z.unknown()).default({}),
  triggerRef: z.string().max(200).optional(),
  agentTrace: z.array(z.string().max(500)).max(12).default([]),
  /** Also gate a Sepolia (Bloxchain) transfer with the same jury verdict. The recipient is fixed by env, never by the caller. */
  bloxchain: z.boolean().default(false),
});
export type ProposalInput = z.infer<typeof proposalInput>;

/** A failure the caller should see, with the HTTP status it maps to. */
export class DecisionError extends Error {
  constructor(public status: number, public code: string, message: string, public detail?: unknown) {
    super(message);
  }
}

const defaultVault = () => `vault.${env("ENS_PARENT_NAME")}`;

/** Stablecoin amounts are worth 1:1. Anything else has no price yet, so it is not assumed small. */
function usdValue(tokenIn: string, amount: string): number | null {
  return tokenIn === process.env.TOKEN_USDC_ID ? Number(amount) : null;
}

/**
 * Routing rule: a move goes to petty cash only when its value is known and below both ENS limits.
 * Everything else, including a token we cannot price, needs the jury.
 */
export function route(value: number | null, rules: { limit: number; pettyCap: number }): "petty" | "jury" {
  return value !== null && value < rules.limit && value <= rules.pettyCap ? "petty" : "jury";
}

/** The petty account must hold this much HBAR to pay for a swap. */
const PETTY_MIN_HBAR = 2;

/**
 * A petty swap skips the jury, so it has to be safe on its own: the token cannot be one the issuer can
 * freeze or wipe, the pool has to exist and absorb the trade, and the petty account has to be able to pay.
 * Transfers never go to petty cash. Anything that fails here simply goes to the jury instead.
 */
async function pettyEligible(input: ProposalInput, pettyAccount: string | null): Promise<boolean> {
  if (input.action !== "swap" || !input.tokenOut || !pettyAccount) return false;
  try {
    const [out, acct, pool] = await Promise.all([
      getToken(input.tokenOut),
      getAccount(pettyAccount),
      readPool(process.env.SAUCERSWAP_FACTORY_ID ?? "0.0.9959", input.tokenIn, input.tokenOut, Number(input.amount)),
    ]);
    const rug = hasRugKeys(out);
    const held = acct.balance.tokens.find((t) => t.token_id === input.tokenIn)?.balance ?? 0;
    const dec = Number((await getToken(input.tokenIn)).decimals);
    return !rug.wipe && !rug.freeze && !!pool && pool.priceImpact <= MAX_PRICE_IMPACT && held / 10 ** dec >= Number(input.amount) && acct.balance.balance >= PETTY_MIN_HBAR * 1e8;
  } catch {
    return false;
  }
}

const vaultCache = new Map<string, { at: number; row: typeof vaults.$inferSelect }>();

async function ensureVault(name: string, rules: Awaited<ReturnType<typeof readVaultRules>>) {
  // The vault row only changes if ENS changes where the vault lives, so a minute-old copy of it is as good as a fresh upsert.
  const hit = vaultCache.get(name);
  if (hit && Date.now() - hit.at < 60_000 && hit.row.hederaAccount === rules.hederaVault && hit.row.hcsTopic === rules.hcsTopic) return hit.row;
  const db = getDb();
  const [row] = await db
    .insert(vaults)
    .values({
      ensName: name,
      hederaAccount: rules.hederaVault,
      hcsTopic: rules.hcsTopic,
      pettyAccount: process.env.PETTY_ACCOUNT_ID ?? null,
      tradingAccount: process.env.AGENT_ACCOUNT_ID ?? null,
    })
    .onConflictDoUpdate({ target: vaults.ensName, set: { hederaAccount: rules.hederaVault, hcsTopic: rules.hcsTopic } })
    .returning();
  vaultCache.set(name, { at: Date.now(), row: row! });
  return row!;
}

/** Steps 1 to 3 of a decision: read rules, check drift, route, create the schedule, seal the proposal. */
export async function createProposal(input: ProposalInput) {
  const vaultName = input.vaultName ?? defaultVault();
  const rules = await readVaultRules(vaultName);
  if (rules.paused) throw new DecisionError(423, "paused", "The vault is paused in ENS. Proposals are refused.");

  const jurors = await Promise.all(rules.jurors.map(readJuror));
  const drift = await checkDrift(rules, jurors);
  if (!drift.ok) throw new DecisionError(409, "drift", "ENS and the vault key disagree. Refusing to run.", drift.reasons);

  const db = getDb();
  const vault = await ensureVault(vaultName, rules);
  let path = route(usdValue(input.tokenIn, input.amount), rules);
  if (path === "petty" && !(await pettyEligible(input, vault.pettyAccount))) path = "jury";

  const [row] = await db
    .insert(proposals)
    .values({
      vaultId: vault.id,
      chain: "hedera",
      action: input.action,
      token: input.tokenIn,
      amount: input.amount,
      structuredClaim: { ...input.structuredClaim, tokenOut: input.tokenOut, recipient: input.recipient, minOut: input.minOut, path },
      agentTrace: input.agentTrace.join("\n") || null,
      triggerRef: input.triggerRef ?? null,
      status: path === "petty" ? "petty" : "pending",
      step: 0,
    })
    .returning();
  const id = row!.id;

  // Petty cash needs no jury and no schedule: the agent spends its own small budget directly.
  if (path === "petty") {
    const done = await executePetty(id);
    return { id, path, status: done.ok ? ("petty" as const) : ("failed" as const), executedTx: done.txId, hcsSeq: done.seq, error: done.error };
  }

  try {
    const { client, key } = operator();
    // Optional second venue: the agent asks the governed Sepolia account for a transfer first. Bloxchain holds it
    // until the jury relay approves or cancels it from the sealed votes. Done before the schedule so a failure leaves nothing behind.
    let evm: { account: string; txId: string; amount: string; to: string; requestTx: string } | null = null;
    if (input.bloxchain) {
      const { bloxEnv, requestTransfer } = await import("@dissent/shared/bloxchain");
      const to = process.env.BLOXCHAIN_RECIPIENT;
      const amount = process.env.BLOXCHAIN_DEMO_AMOUNT ?? "5";
      if (!to) throw new DecisionError(503, "bloxchain_off", "BLOXCHAIN_RECIPIENT is not set.");
      const req = await requestTransfer(to as `0x${string}`, BigInt(Math.round(Number(amount) * 1e6)));
      evm = { account: bloxEnv().account, txId: req.txId.toString(), amount, to, requestTx: req.hash };
    }
    const move = await buildMove(
      { action: input.action, vault: rules.hederaVault, tokenIn: input.tokenIn, tokenOut: input.tokenOut, amount: input.amount, recipient: input.recipient, minOut: input.minOut },
      { router: env("SAUCERSWAP_ROUTER_ID") },
    );
    const schedule = await createSchedule(client, move, { memo: `dissent ${id}`, adminKey: key, payer: rules.hederaVault });
    const proposal = proposalSchema.parse({
      vault: rules.hederaVault,
      action: input.action,
      tokenIn: input.tokenIn,
      tokenOut: input.tokenOut,
      amount: input.amount,
      recipient: input.recipient,
      minOut: input.minOut,
      structuredClaim: evm ? { ...input.structuredClaim, bloxchain: { account: evm.account, txId: evm.txId, amount: evm.amount } } : input.structuredClaim,
      triggerRef: input.triggerRef,
    });
    const posted = await postMessage(client, rules.hcsTopic, { type: "proposal", proposalId: id, proposal, scheduleId: schedule.scheduleId });
    await db
      .update(proposals)
      .set({ scheduleId: schedule.scheduleId, hcsSeq: posted.seq, step: 1, ...(evm ? { structuredClaim: { ...(row!.structuredClaim as object), bloxchain: evm } } : {}) })
      .where(eq(proposals.id, id));
    return { id, path, status: "pending" as const, scheduleId: schedule.scheduleId, hcsSeq: posted.seq };
  } catch (e) {
    await db.update(proposals).set({ status: "failed", error: String(e).slice(0, 500) }).where(eq(proposals.id, id));
    throw e;
  }
}

/**
 * Runs a petty-cash swap from the agent's own account and records it. The swap is submitted once: a
 * database claim stops a second caller, and a failure ends in "failed" instead of being retried,
 * because retrying a swap that may already have landed would spend the budget twice.
 */
export async function executePetty(id: string): Promise<{ ok: boolean; txId?: string; seq?: number; error?: string }> {
  const db = getDb();
  const [claimed] = await db
    .update(proposals)
    .set({ leaseUntil: sql`now() + interval '90 seconds'` })
    .where(and(eq(proposals.id, id), eq(proposals.status, "petty"), isNull(proposals.executedTx), isNull(proposals.error), or(isNull(proposals.leaseUntil), lt(proposals.leaseUntil, sql`now()`))))
    .returning();
  if (!claimed) return { ok: false, error: "already running or finished" };

  try {
    const [vault] = await db.select().from(vaults).where(eq(vaults.id, claimed.vaultId));
    const claim = claimed.structuredClaim as { tokenOut?: string; minOut?: string };
    if (claimed.action !== "swap" || !claim.tokenOut || !vault?.pettyAccount) throw new Error("not a petty swap");

    const { client: petty } = pettyOperator();
    const move = await buildMove(
      { action: "swap", vault: vault.pettyAccount, tokenIn: claimed.token, tokenOut: claim.tokenOut, amount: claimed.amount, minOut: claim.minOut },
      { router: env("SAUCERSWAP_ROUTER_ID") },
    );
    const res = await move.execute(petty);
    await res.getReceipt(petty);
    // Same shape the mirror node and HashScan use for a transaction ID: account-seconds-nanos.
    const [acct, ts] = res.transactionId.toString().split("@");
    const txId = `${acct}-${ts!.replace(".", "-")}`;

    const { client } = operator();
    const posted = await postMessage(client, vault.hcsTopic, { type: "trade", proposalId: id, txId });
    await db.update(proposals).set({ executedTx: txId, hcsSeq: posted.seq, step: 5, leaseUntil: null }).where(eq(proposals.id, id));
    await db.insert(executions).values({ proposalId: id, kind: "swap", txId, status: "executed" });
    return { ok: true, txId, seq: posted.seq };
  } catch (e) {
    const error = String(e).slice(0, 500);
    await db.update(proposals).set({ status: "failed", error, leaseUntil: null }).where(eq(proposals.id, id));
    return { ok: false, error };
  }
}

/** Takes the step lease, or returns null when another caller holds it. */
async function lease(id: string) {
  const db = getDb();
  const [row] = await db
    .update(proposals)
    .set({ leaseUntil: sql`now() + interval '90 seconds'` })
    .where(and(eq(proposals.id, id), or(isNull(proposals.leaseUntil), lt(proposals.leaseUntil, sql`now()`))))
    .returning();
  return row ?? null;
}

/** How long a decision keeps retrying a juror that has not finished a step. */
const GRACE_MS = 150_000;

export const STEP_NAMES = ["created", "scheduled", "evaluated", "revealed", "signed", "settled"] as const;

/**
 * Runs the next incomplete step and returns. Safe to call repeatedly, from several tabs, or after a
 * crash: a lease stops two callers running the same step, each step checks the topic or the mirror
 * node before it acts, and the step counter only moves after the work is confirmed.
 */
export async function advance(id: string) {
  const db = getDb();
  const held = await lease(id);
  if (!held) {
    const cur = await getState(id);
    return { ...cur, ran: null as string | null, busy: true };
  }

  let ran: string | null = null;
  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    await db.update(proposals).set({ leaseUntil: null }).where(eq(proposals.id, id));
  };
  try {
    const p = held;
    const settling = p.step === 4 && (p.status === "allowed" || p.status === "blocked");
    if ((p.status !== "pending" && !settling) || p.step < 1 || p.step >= 5 || !p.scheduleId || p.hcsSeq === null) {
      // A settled decision whose Sepolia request is still waiting gets settled here, so a failed first try heals on the next call.
      if (p.step >= 5) await settleBloxchain(id).catch((e) => console.error("bloxchain settle failed", e));
      return { ...(await getState(id)), ran, busy: false };
    }
    const body = { proposalId: id, hcsSeq: p.hcsSeq };

    // A step only counts once every juror finished it. Jurors are idempotent, so retrying is safe.
    // A juror that stays down past the grace period is given up on: it simply counts as a no.
    const age = Date.now() - new Date(p.createdAt).getTime();
    const gaveUp = age > GRACE_MS;
    const stepName = ({ 1: "evaluate", 2: "reveal", 3: "sign" } as const)[p.step as 1 | 2 | 3];
    if (stepName) {
      const results = await pokeAll(stepName, body);
      ran = stepName;
      const allDone = results.every((r) => r.done);
      // Reveal now signs too, so when every juror is settled the sign step is skipped.
      const bump = stepName === "reveal" && allDone && results.every((r) => r.settled) ? 2 : 1;
      const signedCount = results.filter((r) => r.signed).length;
      if (allDone || gaveUp) await db.update(proposals).set({ step: p.step + bump, ...(stepName !== "evaluate" ? { signatures: signedCount } : {}) }).where(and(eq(proposals.id, id), eq(proposals.step, p.step)));
    } else if (p.step === 4) {
      await settle(id, p.scheduleId);
      ran = "settle";
    }
    const [state] = await Promise.all([getState(id), release()]);
    return { ...state, ran, busy: false };
  } finally {
    await release();
  }
}

/**
 * The jury relay. If this decision also holds a Sepolia request, read the sealed votes from the topic and sign an
 * approval when two valid yes votes are there, a cancellation otherwise. The broadcaster submits it. Seals what it did
 * on the topic. Idempotent: a recorded settlement is never repeated.
 */
export async function settleBloxchain(id: string) {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  const evm = (p?.structuredClaim as { bloxchain?: { txId: string } } | null)?.bloxchain;
  if (!p || !evm || p.step < 5) return null;
  const done = (await db.select().from(executions).where(eq(executions.proposalId, id))).find((x) => x.kind === "bloxchain_approve" || x.kind === "bloxchain_cancel");
  if (done) return done;
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p.vaultId));
  const msgs = forProposal(await readTopic(vault!.hcsTopic, Math.max(1, p.hcsSeq ?? 1)), id);
  const reading = await readRelayVerdict(msgs);
  const { settleRequest } = await import("@dissent/shared/bloxchain");
  const res = await settleRequest(BigInt(evm.txId), reading.approve ? "approve" : "cancel");
  const [row] = await db.insert(executions).values({ proposalId: id, kind: reading.approve ? "bloxchain_approve" : "bloxchain_cancel", txId: res.hash, status: "executed" }).returning();
  await postMessage(operator().client, vault!.hcsTopic, { type: "outcome", proposalId: id, label: `sepolia ${reading.approve ? "approved" : "cancelled"} by the jury relay with ${reading.yes} valid yes of 3: ${res.hash}` });
  return row;
}

/** Reads what Hedera did with the schedule, records it once, and posts the result to the topic once. */
async function settle(id: string, scheduleId: string) {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p!.vaultId));
  const { client, key } = operator();
  let sched = await getSchedule(scheduleId);
  // Two signatures were submitted, so the swap is running. The mirror node trails consensus by a few seconds, so wait for it
  // instead of reading "not executed" too early and deleting a schedule that is about to run.
  if ((p!.signatures ?? 0) >= 2) {
    for (let i = 0; i < 20 && sched.executed_timestamp === null && !sched.deleted; i++) {
      await new Promise((r) => setTimeout(r, 700));
      sched = await getSchedule(scheduleId);
    }
  }
  const executed = sched.executed_timestamp !== null;
  // Only juror keys count. The operator also signs (to create the schedule) and must not inflate the tally.
  const jurorKeys = (await Promise.all((await readVaultRules(vault!.ensName)).jurors.map(readJuror))).map((j) => j.pubkey);
  const signatures = countSignatures(sched, jurorKeys);

  // Fewer than two signatures: the money must never move, so delete the schedule instead of letting it linger.
  if (!executed && !sched.deleted) await deleteSchedule(client, scheduleId, key);

  const topic = vault!.hcsTopic;

  // The scheduled transaction that actually ran has its own ID, separate from the schedule's. It is the
  // swap the vault made, so it is what gets recorded and sealed on the topic.
  const executedTx = executed ? ((await getTransactionAt(sched.executed_timestamp!))?.transaction_id ?? null) : null;

  // The money has either moved or it has not, and the database can say so now. The two HCS posts below take a few seconds,
  // and the step counter stays at 4 until they land, so a crash here resumes the posts instead of skipping them.
  await db.update(proposals).set({ status: executed ? "allowed" : "blocked", signatures, executedTx }).where(and(eq(proposals.id, id), eq(proposals.step, 4)));

  // Idempotent: if a trade or result for this proposal is already on the topic, do not post another.
  // The trade goes first so the result stays the last message of a decision.
  const onTopic = forProposal(await readTopic(topic, p!.hcsSeq ?? 1), id);
  if (executedTx && !onTopic.some((m) => m.msg.type === "trade")) await postMessage(client, topic, { type: "trade", proposalId: id, txId: executedTx });
  const existing = onTopic.find((m) => m.msg.type === "result");
  const resultSeq = existing ? existing.seq : (await postMessage(client, topic, { type: "result", proposalId: id, status: executed ? "allowed" : "blocked" })).seq;

  await db
    .update(proposals)
    .set({ status: executed ? "allowed" : "blocked", step: 5, resultSeq, signatures, executedTx })
    .where(and(eq(proposals.id, id), eq(proposals.step, 4)));
  const [done] = await db.select().from(executions).where(eq(executions.proposalId, id));
  if (!done) await db.insert(executions).values({ proposalId: id, kind: p!.action === "swap" ? "swap" : "release", txId: executedTx ?? scheduleId, status: executed ? "executed" : "deleted" });

  await settleBloxchain(id).catch((e) => console.error("bloxchain settle failed", e));

  // The app's one ENS permission: the status record. Best effort and unawaited, so a slow or failing write never holds up a decision.
  void publishStatus(vault!.ensName, `last decision ${id.slice(0, 8)} ${executed ? "allowed" : "blocked"} with ${signatures} juror signature${signatures === 1 ? "" : "s"} at ${new Date().toISOString()}`).catch(() => null);
}

export async function getState(id: string) {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  if (!p) throw new DecisionError(404, "not_found", "No such decision.");
  const claim = (p.structuredClaim as { bloxchain?: { account: string; txId: string; requestTx: string; amount: string } } | null)?.bloxchain;
  const [[vault], execs] = await Promise.all([db.select().from(vaults).where(eq(vaults.id, p.vaultId)), claim ? db.select().from(executions).where(eq(executions.proposalId, id)) : Promise.resolve([])]);
  const settled = execs.find((x) => x.kind === "bloxchain_approve" || x.kind === "bloxchain_cancel");
  return {
    id: p.id,
    evm: claim ? { account: claim.account, requestId: claim.txId, requestTx: claim.requestTx, amount: claim.amount, settled: settled ? { action: settled.kind === "bloxchain_approve" ? ("approve" as const) : ("cancel" as const), tx: settled.txId ?? "" } : undefined } : undefined,
    status: p.status,
    step: p.step,
    stepName: STEP_NAMES[Math.min(p.step, STEP_NAMES.length - 1)]!,
    done: p.status !== "pending",
    action: p.action,
    token: p.token,
    amount: p.amount,
    path: (p.structuredClaim as { path?: string } | null)?.path === "petty" ? ("petty" as const) : ("jury" as const),
    tokenOut: (p.structuredClaim as { tokenOut?: string } | null)?.tokenOut ?? null,
    triggerRef: p.triggerRef,
    agentTrace: p.agentTrace ? p.agentTrace.split("\n") : [],
    executedTx: p.executedTx,
    scheduleId: p.scheduleId,
    hcsSeq: p.hcsSeq,
    resultSeq: p.resultSeq,
    signatures: p.signatures,
    topic: vault?.hcsTopic ?? null,
    error: p.error,
    createdAt: p.createdAt,
  };
}

// ── Owner override ─────────────────────────────────────────────────────────

export interface OverrideAuth {
  /** Demo mode: the server signs with OWNER_DEMO_KEY. Off unless OVERRIDE_DEMO is set to yes, and never set on a real deployment. */
  demo?: boolean;
  /** Hex ECDSA signature by the owner key over overrideMessage(id, action, signedAt). */
  signature?: string;
  signedAt?: number;
}

export const overrideMessage = (id: string, action: string, signedAt: number) => `dissent-override:${id}:${action}:${signedAt}`;

async function authoriseOwner(id: string, action: string, auth: OverrideAuth, vaultName: string): Promise<"demo" | "signature"> {
  if (auth.demo) {
    if (process.env.OVERRIDE_DEMO !== "yes" || !process.env.OWNER_DEMO_KEY) throw new DecisionError(403, "demo_off", "Demo override is not enabled on this deployment.");
    return "demo";
  }
  if (!auth.signature || !auth.signedAt) throw new DecisionError(401, "unauthorised", "An owner signature is required.");
  if (Math.abs(Date.now() - auth.signedAt) > 5 * 60_000) throw new DecisionError(401, "stale", "The signature is older than five minutes.");
  const rules = await readVaultRules(vaultName);
  const jurors = await Promise.all(rules.jurors.map(readJuror));
  const owner = ownerLeaf(parseMirrorKey((await getAccount(rules.hederaVault)).key), jurors.map((j) => j.pubkey));
  if (!owner) throw new DecisionError(500, "no_owner", "Could not find the owner key on the vault.");
  let ok = false;
  try {
    ok = PublicKey.fromStringECDSA(owner).verify(Buffer.from(overrideMessage(id, action, auth.signedAt)), Buffer.from(auth.signature.replace(/^0x/, ""), "hex"));
  } catch {
    ok = false;
  }
  if (!ok) throw new DecisionError(401, "unauthorised", "That signature is not from the vault owner.");
  return "signature";
}

/**
 * The owner can always act. "cancel" deletes the schedule of a decision still in flight and seals a blocked
 * result. "approve" re-runs a blocked move with the owner's signature alone, which the vault key allows; it needs
 * the owner key, so it is only available in demo mode. Both are sealed on the topic (a trade message and an
 * `outcome` message naming the owner), so a replay shows them.
 */
export async function overrideDecision(id: string, action: "approve" | "cancel", auth: OverrideAuth) {
  const db = getDb();
  const [first] = await db.select().from(proposals).where(eq(proposals.id, id));
  if (!first) throw new DecisionError(404, "not_found", "No such decision.");
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, first.vaultId));
  const how = await authoriseOwner(id, action, auth, vault!.ensName);

  if (action === "cancel" ? first.status !== "pending" : first.status !== "blocked")
    throw new DecisionError(409, "not_overridable", action === "cancel" ? "Only a decision still in flight can be cancelled." : "Only a blocked decision can be approved by the owner. Let the jury finish first.");
  const held = await lease(id);
  if (!held) throw new DecisionError(409, "busy", "A step is running on this decision. Try again in a moment.");

  try {
    const { client, key } = operator();
    const topic = vault!.hcsTopic;
    const onTopic = forProposal(await readTopic(topic, Math.max(1, held.hcsSeq ?? 1)), id);

    if (action === "cancel") {
      if (held.scheduleId) {
        const s = await getSchedule(held.scheduleId);
        if (!s.executed_timestamp && !s.deleted) await deleteSchedule(client, held.scheduleId, key);
      }
      const resultSeq = onTopic.find((m) => m.msg.type === "result")?.seq ?? (await postMessage(client, topic, { type: "result", proposalId: id, status: "blocked" })).seq;
      await postMessage(client, topic, { type: "outcome", proposalId: id, label: `cancelled by the owner (${how})` });
      await db.update(proposals).set({ status: "blocked", step: 5, resultSeq }).where(eq(proposals.id, id));
      return { ...(await getState(id)), override: "cancelled" as const };
    }

    if (how !== "demo") throw new DecisionError(501, "needs_owner_key", "Approving needs the owner to sign the schedule in a wallet. That is not enabled here.");
    const claim = (held.structuredClaim ?? {}) as { tokenOut?: string; recipient?: string; minOut?: string };
    const rules = await readVaultRules(vault!.ensName);
    const move = await buildMove(
      { action: held.action as "swap" | "transfer", vault: rules.hederaVault, tokenIn: held.token, tokenOut: claim.tokenOut, amount: held.amount, recipient: claim.recipient, minOut: claim.minOut },
      { router: env("SAUCERSWAP_ROUTER_ID") },
    );
    // A fresh schedule: the jury's was deleted when it blocked. The owner's signature alone satisfies the vault key.
    const sched = await createSchedule(client, move, { memo: `dissent override ${id}`, adminKey: key, payer: rules.hederaVault });
    const owner = PrivateKey.fromStringECDSA(env("OWNER_DEMO_KEY"));
    const signed = await new ScheduleSignTransaction().setScheduleId(ScheduleId.fromString(sched.scheduleId)).freezeWith(client).sign(owner);
    await (await signed.execute(client)).getReceipt(client);

    let ran = await getSchedule(sched.scheduleId);
    for (let i = 0; i < 8 && !ran.executed_timestamp; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      ran = await getSchedule(sched.scheduleId);
    }
    if (!ran.executed_timestamp) throw new DecisionError(502, "not_executed", "The owner's signature was submitted but the schedule has not executed yet.");
    const txId = (await getTransactionAt(ran.executed_timestamp))?.transaction_id ?? sched.scheduleId;
    await postMessage(client, topic, { type: "trade", proposalId: id, txId });
    await postMessage(client, topic, { type: "outcome", proposalId: id, label: "approved by the owner, overriding the jury" });
    await db.update(proposals).set({ status: "overridden", executedTx: txId, step: 5 }).where(eq(proposals.id, id));
    await db.insert(executions).values({ proposalId: id, kind: held.action === "swap" ? "swap" : "release", txId, status: "executed" });
    return { ...(await getState(id)), override: "approved" as const };
  } finally {
    await db.update(proposals).set({ leaseUntil: null }).where(eq(proposals.id, id));
  }
}
