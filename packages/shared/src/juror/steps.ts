import { ScheduleId, ScheduleSignTransaction } from "@hashgraph/sdk";
import { z } from "zod";
import type { Flag, JurorRole } from "../constants";
import { sha256Hex, hashReasons, makeCommit, newSalt, verifyReveal } from "../hash";
import { proposalSchema, type JurorOutput, type Proposal } from "../schemas";
import { checkDrift, forProposal, postMessage, readJuror, readTopic, readVaultRules, verifySchedule, type VaultRules } from "../chain";
import { jurorClient, jurorConfig, type JurorConfig } from "./config";
import { chainEvidence, loadProposal, skepticEvidence, sourceEvidence } from "./evidence";
import { askModel } from "./model";
import { chainRules, sourceRules, type HardResult } from "./rules";
import { getVote, insertVote, setCommitSeq, setRevealSeq, setSignTx } from "./store";

export const stepBody = z.object({ proposalId: z.string().min(1).max(64), hcsSeq: z.number().int().positive() });
export type StepBody = z.infer<typeof stepBody>;

const vaultName = () => `vault.${process.env.ENS_PARENT_NAME}`;
const router = () => process.env.SAUCERSWAP_ROUTER_ID ?? "0.0.19264";

type Ground = { rules: VaultRules; driftOk: boolean; driftReasons: string[] };
let groundCache: { at: number; value: Promise<Ground> } | null = null;
const GROUND_TTL_MS = 8_000;

/**
 * The juror re-reads the vault's rules and the drift state itself. It never trusts what the orchestrator saw.
 * One decision calls evaluate, reveal and sign within seconds of each other, so a read is reused for 8 seconds:
 * still the juror's own read of ENS, just not three slow RPC round trips in a row. A failed read is never cached.
 */
function readGround(): Promise<Ground> {
  if (groundCache && Date.now() - groundCache.at < GROUND_TTL_MS) return groundCache.value;
  const value = (async () => {
    const rules = await readVaultRules(vaultName());
    const jurors = await Promise.all(rules.jurors.map(readJuror));
    const drift = await checkDrift(rules, jurors);
    return { rules, driftOk: drift.ok, driftReasons: drift.reasons };
  })();
  groundCache = { at: Date.now(), value };
  value.catch(() => {
    if (groundCache?.value === value) groundCache = null;
  });
  return value;
}

export interface Verdict {
  output: JurorOutput;
  bundle: Record<string, unknown>;
  model: string;
  timedOut: boolean;
  error?: string;
}

/** Evidence, then hard rules, then (only if they pass) the model. Shared by evaluate and the MCP dry run. */
async function judge(cfg: JurorConfig, proposal: Proposal, ctx: { proposalId: string; rules: VaultRules; driftOk: boolean; sched: { ok: boolean; reasons: string[] } }): Promise<Verdict> {
  let hard: HardResult;
  let evidence: Record<string, unknown>;

  if (cfg.role === "chain") {
    const ev = await chainEvidence(proposal, ctx.sched, ctx.driftOk);
    hard = chainRules(ev);
    evidence = ev as unknown as Record<string, unknown>;
  } else if (cfg.role === "source") {
    const ev = await sourceEvidence(proposal, vaultName(), ctx.sched.ok);
    hard = sourceRules(ev);
    evidence = ev as unknown as Record<string, unknown>;
  } else {
    evidence = await skepticEvidence(proposal, ctx.rules.hederaVault, ctx.proposalId);
    hard = { forceNo: false, flags: [], reasons: [] };
  }

  if (ctx.rules.paused) hard = { forceNo: true, flags: hard.flags, reasons: ["The vault is paused in ENS.", ...hard.reasons] };

  if (hard.forceNo) {
    return {
      output: { vote: "no", confidence: 1, reasons: hard.reasons.slice(0, 3).map((r) => r.slice(0, 140)), flags: hard.flags },
      bundle: { proposal, evidence, hardRules: hard },
      model: "hard-rule",
      timedOut: false,
    };
  }

  const m = await askModel(cfg, { proposal, ...evidence });
  // The hard rules found nothing, so the model's flags are advisory; keep only known ones.
  return { output: m.output, bundle: { proposal, evidence, hardRules: hard, model: m.model }, model: m.model, timedOut: m.timedOut, error: m.error };
}

/** Step 4: read the proposal from HCS, investigate, decide, seal a commit. Idempotent. */
export async function evaluate(role: JurorRole, body: StepBody) {
  const cfg = jurorConfig(role);
  const { rules, driftOk } = await readGround();
  const topic = rules.hcsTopic;
  const client = jurorClient(cfg);

  try {
    let row = await getVote(cfg.schema, body.proposalId);
    if (!row) {
      const { proposal, scheduleId } = await loadProposal(topic, body.proposalId, body.hcsSeq);
      const sched = await verifySchedule(scheduleId, body.proposalId, proposal, router());
      const v = await judge(cfg, proposal, { proposalId: body.proposalId, rules, driftOk, sched });

      const salt = newSalt();
      const reasonsHash = hashReasons(v.output.reasons);
      const commit = makeCommit({ vote: v.output.vote, confidence: v.output.confidence, reasonsHash, salt });
      const bundleHash = sha256Hex(JSON.stringify(v.bundle));

      // Store the sealed vote BEFORE posting it, so a crash between the two can never produce a second, different vote.
      await insertVote(cfg.schema, {
        proposal_id: body.proposalId,
        bundle_json: v.bundle,
        bundle_hash: bundleHash,
        commit_hash: commit,
        vote: v.output.vote,
        confidence: v.output.confidence,
        reasons_json: v.output.reasons,
        flags: v.output.flags,
        salt,
        timed_out: v.timedOut,
        error: v.error ?? null,
      });
      row = await getVote(cfg.schema, body.proposalId);
    }
    if (!row || !row.commit_hash) throw new Error("vote row missing");
    if (row.commit_seq) return { role, committed: true, seq: row.commit_seq, resumed: true };

    // Adopt a commit that was posted before a crash instead of posting a second one.
    const onTopic = forProposal(await readTopic(topic, body.hcsSeq), body.proposalId).find((m) => m.msg.type === "commit" && m.msg.juror === role);
    if (onTopic) {
      await setCommitSeq(cfg.schema, body.proposalId, onTopic.seq);
      return { role, committed: true, seq: onTopic.seq, resumed: true };
    }
    // The evidence hash and the commit are independent messages, so they reach consensus together instead of one after the other.
    const [, posted] = await Promise.all([
      postMessage(client, topic, { type: "evidence_hash", proposalId: body.proposalId, juror: role, hash: row.bundle_hash! }),
      postMessage(client, topic, { type: "commit", proposalId: body.proposalId, juror: role, commit: row.commit_hash }),
    ]);
    await setCommitSeq(cfg.schema, body.proposalId, posted.seq);
    return { role, committed: true, seq: posted.seq, resumed: false };
  } finally {
    client.close();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Step 5: wait until all three commits exist, then reveal. Never reveals early, so no juror can copy another. */
export async function reveal(role: JurorRole, body: StepBody, waitMs = 20_000) {
  const cfg = jurorConfig(role);
  const { rules } = await readGround();
  const topic = rules.hcsTopic;
  const row = await getVote(cfg.schema, body.proposalId);
  if (!row?.commit_seq || !row.salt || !row.vote) return { role, revealed: false, reason: "no sealed vote to reveal" };
  if (row.reveal_seq) return { role, revealed: true, seq: row.reveal_seq, resumed: true };

  const deadline = Date.now() + waitMs;
  let commits = new Set<string>();
  for (;;) {
    const msgs = forProposal(await readTopic(topic, body.hcsSeq), body.proposalId);
    commits = new Set(msgs.filter((m) => m.msg.type === "commit").map((m) => (m.msg as { juror: string }).juror));
    if (commits.size >= 3 || Date.now() >= deadline) break;
    await sleep(600);
  }
  if (commits.size < 3) return { role, revealed: false, reason: `only ${commits.size} of 3 commits on the topic` };

  const client = jurorClient(cfg);
  try {
    // All three commits are sealed, so a yes juror may sign now. The reveal and the signature are independent
    // transactions, so they go to consensus together.
    const signing = row.vote === "yes" ? signCore(cfg, role, body, topic, row) : null;
    const [posted, signed] = await Promise.all([postMessage(client, topic, {
      type: "reveal",
      proposalId: body.proposalId,
      juror: role,
      vote: row.vote,
      confidence: row.confidence!,
      reasons: row.reasons_json ?? [],
      flags: (row.flags ?? []) as Flag[],
      salt: row.salt,
    }), signing ?? Promise.resolve(null)]);
    await setRevealSeq(cfg.schema, body.proposalId, posted.seq);
    // settled: this juror has nothing left to do (it signed, or it voted no), so the orchestrator can skip the sign step.
    return { role, revealed: true, seq: posted.seq, resumed: false, signed: signed?.signed === true, settled: signed ? signed.signed === true : row.vote !== "yes" };
  } finally {
    client.close();
  }
}

type RowT = NonNullable<Awaited<ReturnType<typeof getVote>>>;

/**
 * Checks the sealed commit on the topic and the schedule itself, then signs. Used by the sign step and by reveal,
 * which runs it alongside the reveal post so the two consensus rounds overlap instead of queueing.
 */
async function signCore(cfg: JurorConfig, role: JurorRole, body: StepBody, topic: string, row: RowT) {
  if (row.sign_tx_id) return { role, signed: true, txId: row.sign_tx_id, resumed: true };
  if (row.vote !== "yes") return { role, signed: false, reason: "voted no" };

  // The commit on the topic must match what we are about to act on, and the reveal must be valid.
  const [topicMsgs, loaded] = await Promise.all([readTopic(topic, body.hcsSeq), loadProposal(topic, body.proposalId, body.hcsSeq)]);
  const msgs = forProposal(topicMsgs, body.proposalId);
  const commitMsg = msgs.find((m) => m.msg.type === "commit" && m.msg.juror === role);
  if (!commitMsg || commitMsg.msg.type !== "commit" || !verifyReveal(commitMsg.msg.commit, { vote: row.vote, confidence: row.confidence!, reasonsHash: hashReasons(row.reasons_json ?? []), salt: row.salt! }))
    return { role, signed: false, reason: "reveal does not match the sealed commit" };

  const { proposal, scheduleId } = loaded;
  const sched = await verifySchedule(scheduleId, body.proposalId, proposal, router());
  if (!sched.ok) return { role, signed: false, reason: `schedule mismatch: ${sched.reasons[0]}` };

  const client = jurorClient(cfg);
  try {
    const res = await new ScheduleSignTransaction().setScheduleId(ScheduleId.fromString(scheduleId)).execute(client);
    const txId = res.transactionId.toString();
    // The signature message records the submission and only needs the transaction id, so it is posted while the receipt is awaited.
    await Promise.all([res.getReceipt(client), postMessage(client, topic, { type: "signature", proposalId: body.proposalId, juror: role, txId })]);
    await setSignTx(cfg.schema, body.proposalId, txId);
    return { role, signed: true, txId, resumed: false };
  } finally {
    client.close();
  }
}

/** Step 6 (a safety net now that reveal signs too): sign the schedule, but only if the vote was yes AND the schedule still matches. */
export async function sign(role: JurorRole, body: StepBody) {
  const cfg = jurorConfig(role);
  const { rules } = await readGround();
  const row = await getVote(cfg.schema, body.proposalId);
  if (!row?.reveal_seq) return { role, signed: false, reason: "has not revealed" };
  return signCore(cfg, role, body, rules.hcsTopic, row);
}

/** MCP `review_move`: the same evidence, hard rules and model, but nothing is posted, stored or signed. */
export async function review(role: JurorRole, raw: unknown) {
  const cfg = jurorConfig(role);
  const proposal = proposalSchema.parse(raw);
  const { rules, driftOk } = await readGround();
  const v = await judge(cfg, proposal, { proposalId: "review", rules, driftOk, sched: { ok: true, reasons: [] } });
  return { juror: role, ...v.output, model: v.model };
}
