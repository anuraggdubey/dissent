import type { ReadMessage } from "../chain/hcs";
import { JUROR_ROLES, type JurorRole } from "../constants";
import { sha256Hex } from "../hash";
import { commitOf } from "../replay";

export type RelayVote = "yes" | "no" | "invalid" | "missing";

export interface RelayReading {
  votes: Record<JurorRole, RelayVote>;
  /** Reveals that match their sealed commit and say yes. */
  yes: number;
  /** The relay approves only when this many valid yes votes are on the topic. */
  needed: number;
  approve: boolean;
}

/**
 * What the jury relay reads before it signs anything. A vote counts only if the juror's reveal hashes to the commit
 * the same juror sealed earlier, so a forged or unsealed reveal is "invalid" and counts as no. Two valid yes votes
 * approve; anything else cancels. Pure over the topic messages, so it is tested without a network.
 */
export async function readRelayVerdict(msgs: ReadMessage[], needed = 2): Promise<RelayReading> {
  const votes = {} as Record<JurorRole, RelayVote>;
  for (const role of JUROR_ROLES) {
    const commit = msgs.find((m) => m.msg.type === "commit" && m.msg.juror === role);
    const reveal = msgs.find((m) => m.msg.type === "reveal" && m.msg.juror === role);
    if (!commit || !reveal || commit.msg.type !== "commit" || reveal.msg.type !== "reveal") {
      votes[role] = "missing";
      continue;
    }
    const ok = (await commitOf({ vote: reveal.msg.vote, confidence: reveal.msg.confidence, reasons: reveal.msg.reasons, salt: reveal.msg.salt }, async (s) => sha256Hex(s))) === commit.msg.commit;
    votes[role] = !ok ? "invalid" : reveal.msg.vote;
  }
  const yes = Object.values(votes).filter((v) => v === "yes").length;
  return { votes, yes, needed, approve: yes >= needed };
}
