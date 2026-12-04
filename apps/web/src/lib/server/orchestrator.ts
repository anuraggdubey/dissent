import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { checkDrift, countSignatures, publishStatus, createSchedule, deleteSchedule, buildMove, forProposal, getAccount, getSchedule, getToken, getTransactionAt, hasRugKeys, postMessage, readJuror, readTopic, readVaultRules } from "@dissent/shared/chain";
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

async function ensureVault(name: string, rules: Awaited<ReturnType<typeof readVaultRules>>) {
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
      structuredClaim: input.structuredClaim,
      triggerRef: input.triggerRef,
    });
    const posted = await postMessage(client, rules.hcsTopic, { type: "proposal", proposalId: id, proposal, scheduleId: schedule.scheduleId });
    await db.update(proposals).set({ scheduleId: schedule.scheduleId, hcsSeq: posted.seq, step: 1 }).where(eq(proposals.id, id));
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
  try {
    const p = held;
    if (p.status !== "pending" || p.step < 1 || p.step >= 5 || !p.scheduleId || p.hcsSeq === null) {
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
      if (allDone || gaveUp) await db.update(proposals).set({ step: p.step + 1 }).where(and(eq(proposals.id, id), eq(proposals.step, p.step)));
    } else if (p.step === 4) {
      await settle(id, p.scheduleId);
      ran = "settle";
    }
    return { ...(await getState(id)), ran, busy: false };
  } finally {
    await db.update(proposals).set({ leaseUntil: null }).where(eq(proposals.id, id));
  }
}

/** Reads what Hedera did with the schedule, records it once, and posts the result to the topic once. */
async function settle(id: string, scheduleId: string) {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p!.vaultId));
  const { client, key } = operator();
  const sched = await getSchedule(scheduleId);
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

  // The app's one ENS permission: the status record. Best effort and unawaited, so a slow or failing write never holds up a decision.
  void publishStatus(vault!.ensName, `last decision ${id.slice(0, 8)} ${executed ? "allowed" : "blocked"} with ${signatures} juror signature${signatures === 1 ? "" : "s"} at ${new Date().toISOString()}`).catch(() => null);
}

export async function getState(id: string) {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  if (!p) throw new DecisionError(404, "not_found", "No such decision.");
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p.vaultId));
  return {
    id: p.id,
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
