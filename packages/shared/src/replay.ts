// Browser-safe replay logic. No Node imports: the replay page runs this in the visitor's browser
// against messages fetched straight from the Hedera mirror node, and the server runs the same code,
// so the two can never disagree about what a line means.

export type Sha256 = (input: string) => Promise<string>;

/** JSON with sorted keys, so two sides that build the same object always produce the same string. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v === undefined ? null : v);
}

/** commit = sha256(vote | confidence | reasons_hash | salt), the same rule the jurors seal with. */
export async function commitOf(r: { vote: string; confidence: number; reasons: string[]; salt: string }, sha: Sha256): Promise<string> {
  const reasonsHash = await sha(JSON.stringify(r.reasons));
  return sha([r.vote, String(r.confidence), reasonsHash, r.salt].join("|"));
}

/** The fields of a topic message that matter, in a fixed shape. Both Hedera and the database are reduced to this. */
export function tupleOf(msg: Record<string, any>, sealedOk?: boolean): Record<string, unknown> | null {
  switch (msg.type) {
    case "proposal":
      return {
        type: "proposal",
        proposalId: msg.proposalId,
        action: msg.proposal?.action ?? null,
        tokenIn: msg.proposal?.tokenIn ?? null,
        tokenOut: msg.proposal?.tokenOut ?? null,
        amount: msg.proposal?.amount ?? null,
        triggerRef: msg.proposal?.triggerRef ?? null,
        scheduleId: msg.scheduleId ?? null,
      };
    case "evidence_hash":
      return { type: "evidence_hash", juror: msg.juror, hash: msg.hash ?? null };
    case "commit":
      return { type: "commit", juror: msg.juror, commit: msg.commit ?? null };
    case "reveal":
      return { type: "reveal", juror: msg.juror, vote: msg.vote, confidence: msg.confidence, reasons: msg.reasons, flags: msg.flags, salt: msg.salt, sealedOk: sealedOk ?? false };
    case "signature":
      return { type: "signature", juror: msg.juror, txId: msg.txId ?? null };
    case "result":
      return { type: "result", status: msg.status };
    case "trade":
      return { type: "trade", txId: msg.txId ?? null };
    default:
      return null;
  }
}

export interface RawLine {
  seq: number;
  msg: Record<string, any>;
}

/**
 * Hashes every line of one decision as it stands on Hedera. A reveal is only "sealed" when the vote
 * it shows hashes to the commit the same juror posted earlier, so a reveal that was never sealed
 * shows up as different from the database even if the database was copied from it.
 */
export async function hashLines(lines: RawLine[], sha: Sha256): Promise<Map<number, string>> {
  const commits = new Map<string, string>();
  for (const l of lines) if (l.msg.type === "commit") commits.set(l.msg.juror, l.msg.commit);
  const out = new Map<number, string>();
  for (const l of lines) {
    const sealedOk = l.msg.type === "reveal" ? (await commitOf(l.msg as never, sha)) === commits.get(l.msg.juror) : undefined;
    const t = tupleOf(l.msg, sealedOk);
    if (t) out.set(l.seq, await sha(canonical(t)));
  }
  return out;
}

/** One-line description of a topic message for the replay list. */
export function summarise(msg: Record<string, any>): string {
  switch (msg.type) {
    case "proposal":
      return `Proposal: ${msg.proposal?.action} ${msg.proposal?.amount}, schedule ${msg.scheduleId}`;
    case "evidence_hash":
      return "Evidence bundle sealed by hash";
    case "commit":
      return "Sealed commit posted";
    case "reveal":
      return `Revealed ${String(msg.vote).toUpperCase()} at ${Math.round(msg.confidence * 100)}% confidence`;
    case "signature":
      return "ScheduleSign submitted";
    case "result":
      return msg.status === "allowed" ? "Executed: two signatures reached" : "Never executed: fewer than two signatures";
    case "trade":
      return `Swap transaction ${msg.txId}`;
    default:
      return String(msg.type);
  }
}
