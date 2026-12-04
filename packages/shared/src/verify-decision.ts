import { eq } from "drizzle-orm";
import { forProposal, readTopic } from "./chain";
import { JUROR_ROLES, type JurorRole } from "./constants";
import { getDb, proposals, vaults } from "./db";
import { sha256Hex } from "./hash";
import { getVote, type VoteRow } from "./juror/store";
import { canonical, commitOf, hashLines, summarise, tupleOf } from "./replay";

export interface ReplayLine {
  seq: number;
  type: "proposal" | "evidence_hash" | "commit" | "reveal" | "signature" | "result" | "trade";
  juror?: JurorRole;
  consensusAt: string;
  summary: string;
  /** Hash of the line as it stands on Hedera. */
  hash: string;
  /** Hash of the same line rebuilt from our database. */
  dbHash: string;
  match: boolean;
}

export interface ReplayReport {
  proposalId: string;
  topic: string;
  lines: ReplayLine[];
  mismatches: number;
  /** Database facts that Hedera does not show at all, such as a stored signature with no topic message. */
  unbacked: string[];
}

const sha = async (s: string) => sha256Hex(s);

/**
 * Reads every topic message of one decision from the mirror node, rebuilds what the database says
 * each message should be, and compares the two. Hedera is the reference: a mismatch means the
 * database (or what the app shows) was changed after the fact.
 */
export async function replayDecision(proposalId: string): Promise<ReplayReport | null> {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, proposalId));
  if (!p) return null;
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p.vaultId));
  if (!vault) return null;

  const msgs = forProposal(await readTopic(vault.hcsTopic, Math.max(1, p.hcsSeq ?? 1)), proposalId);
  const rows = Object.fromEntries(await Promise.all(JUROR_ROLES.map(async (r) => [r, await getVote(`juror_${r}`, proposalId).catch(() => null)]))) as Record<JurorRole, VoteRow | null>;
  const claim = (p.structuredClaim ?? {}) as { tokenOut?: string };

  const hedera = await hashLines(msgs.map((m) => ({ seq: m.seq, msg: m.msg })), sha);

  const dbTuple = async (m: (typeof msgs)[number]): Promise<Record<string, unknown>> => {
    const msg = m.msg as Record<string, any>;
    if (msg.type === "proposal")
      return tupleOf({ type: "proposal", proposalId, proposal: { action: p.action, tokenIn: p.token, tokenOut: claim.tokenOut, amount: p.amount, triggerRef: p.triggerRef }, scheduleId: p.scheduleId })!;
    if (msg.type === "result") return tupleOf({ type: "result", status: p.status === "allowed" ? "allowed" : "blocked" })!;
    if (msg.type === "trade") return tupleOf({ type: "trade", txId: p.executedTx })!;
    const row = rows[msg.juror as JurorRole];
    if (!row) return { missing: msg.type, juror: msg.juror };
    if (msg.type === "evidence_hash") return tupleOf({ type: "evidence_hash", juror: msg.juror, hash: row.bundle_hash })!;
    if (msg.type === "commit") return tupleOf({ type: "commit", juror: msg.juror, commit: row.commit_hash })!;
    if (msg.type === "signature") return tupleOf({ type: "signature", juror: msg.juror, txId: row.sign_tx_id })!;
    const reveal = { vote: row.vote ?? "", confidence: row.confidence ?? 0, reasons: row.reasons_json ?? [], salt: row.salt ?? "" };
    const sealedOk = !!row.commit_hash && (await commitOf(reveal, sha)) === row.commit_hash;
    return tupleOf({ type: "reveal", juror: msg.juror, ...reveal, flags: row.flags ?? [], salt: reveal.salt }, sealedOk)!;
  };

  const lines: ReplayLine[] = [];
  for (const m of msgs) {
    if (!["proposal", "evidence_hash", "commit", "reveal", "signature", "result", "trade"].includes(m.msg.type)) continue;
    const hash = hedera.get(m.seq)!;
    const dbHash = await sha(canonical(await dbTuple(m)));
    lines.push({ seq: m.seq, type: m.msg.type as ReplayLine["type"], juror: "juror" in m.msg ? (m.msg.juror as JurorRole) : undefined, consensusAt: m.consensusAt, summary: summarise(m.msg as Record<string, any>), hash, dbHash, match: hash === dbHash });
  }

  // Things the database claims that the topic never shows.
  const unbacked: string[] = [];
  for (const r of JUROR_ROLES) {
    const row = rows[r];
    if (row?.sign_tx_id && !msgs.some((m) => m.msg.type === "signature" && m.msg.juror === r)) unbacked.push(`${r}: database holds a signature the topic does not show`);
    if (row?.reveal_seq && !msgs.some((m) => m.msg.type === "reveal" && m.msg.juror === r)) unbacked.push(`${r}: database holds a reveal the topic does not show`);
  }
  if (p.executedTx && !msgs.some((m) => m.msg.type === "trade")) unbacked.push("database holds a swap transaction the topic does not show");

  return { proposalId, topic: vault.hcsTopic, lines, mismatches: lines.filter((l) => !l.match).length + unbacked.length, unbacked };
}
