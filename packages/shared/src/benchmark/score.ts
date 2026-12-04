import type { Client } from "@hashgraph/sdk";
import { and, eq, inArray } from "drizzle-orm";
import { priceMove } from "../agent/market";
import { forProposal, postMessage, readTopic } from "../chain";
import { JUROR_ROLES, type JurorRole } from "../constants";
import { getDb, jurors, jurorStats, outcomes, proposals, vaults } from "../db";

/** A token that fell by at least this much since the decision counts as a bad call to have allowed. */
export const DROP_THRESHOLD = 0.1;

export interface ScoreSummary {
  scored: { proposalId: string; label: "dropped" | "held"; dropPct: number }[];
  skipped: { proposalId: string; reason: string }[];
}

/**
 * Scores finished live decisions against what the pool price did afterwards, records an outcome
 * for each, seals it on the topic, and updates the jurors' live counts. A dissent is a vote against
 * the jury's final call; it is "right" when the price move agrees with the dissenter. Run on demand.
 */
export async function scoreLiveDecisions(client: Client): Promise<ScoreSummary> {
  const db = getDb();
  const done = await db.select().from(proposals).where(and(inArray(proposals.status, ["allowed", "blocked"]), eq(proposals.action, "swap")));
  const already = new Set((await db.select().from(outcomes).where(eq(outcomes.source, "live"))).map((o) => o.proposalId));
  const summary: ScoreSummary = { scored: [], skipped: [] };

  const roleIds = {} as Record<JurorRole, string>;
  for (const r of JUROR_ROLES) {
    const [j] = await db.select().from(jurors).where(eq(jurors.ensName, `${r}.jury.${process.env.ENS_PARENT_NAME ?? "dissent.eth"}`));
    if (j) roleIds[r] = j.id;
    else {
      const [made] = await db.insert(jurors).values({ ensName: `${r}.jury.${process.env.ENS_PARENT_NAME ?? "dissent.eth"}`, role: r }).returning();
      roleIds[r] = made!.id;
    }
  }

  const topics = new Map<string, Awaited<ReturnType<typeof readTopic>>>();
  for (const p of done) {
    if (already.has(p.id)) continue;
    const claim = (p.structuredClaim ?? {}) as { tokenOut?: string; path?: string };
    if (claim.path === "petty" || !claim.tokenOut) {
      summary.skipped.push({ proposalId: p.id, reason: "not a jury decision on a token" });
      continue;
    }
    const [vault] = await db.select().from(vaults).where(eq(vaults.id, p.vaultId));
    if (!vault) continue;
    if (!topics.has(vault.hcsTopic)) topics.set(vault.hcsTopic, await readTopic(vault.hcsTopic, 1));
    const msgs = forProposal(topics.get(vault.hcsTopic)!, p.id);
    const votes = Object.fromEntries(msgs.flatMap((m) => (m.msg.type === "reveal" ? [[m.msg.juror, m.msg.vote] as const] : []))) as Partial<Record<JurorRole, "yes" | "no">>;
    if (Object.keys(votes).length < 3) {
      summary.skipped.push({ proposalId: p.id, reason: "fewer than three revealed votes" });
      continue;
    }
    const move = await priceMove(claim.tokenOut, p.createdAt.getTime()).catch(() => null);
    if (!move) {
      summary.skipped.push({ proposalId: p.id, reason: "no pool price before the decision" });
      continue;
    }
    const dropPct = (move.priceAt - move.priceNow) / move.priceAt;
    const dropped = dropPct >= DROP_THRESHOLD;
    const label = dropped ? "dropped" : "held";

    const yes = Object.values(votes).filter((v) => v === "yes").length;
    const final = yes >= 2 ? "yes" : "no";
    for (const role of JUROR_ROLES) {
      const vote = votes[role]!;
      const dissent = vote !== final;
      const right = vote === "no" ? dropped : !dropped;
      const [row] = await db.select().from(jurorStats).where(and(eq(jurorStats.jurorId, roleIds[role]), eq(jurorStats.source, "live")));
      const next = { votes: (row?.votes ?? 0) + 1, dissents: (row?.dissents ?? 0) + (dissent ? 1 : 0), dissentsRight: (row?.dissentsRight ?? 0) + (dissent && right ? 1 : 0), updatedAt: new Date() };
      if (row) await db.update(jurorStats).set(next).where(eq(jurorStats.id, row.id));
      else await db.insert(jurorStats).values({ jurorId: roleIds[role], source: "live", ...next });
    }

    await db.insert(outcomes).values({ proposalId: p.id, source: "live", priceAtDecision: move.priceAt, priceLater: move.priceNow, dropPct, label, scoredAt: new Date() });
    await postMessage(client, vault.hcsTopic, { type: "outcome", proposalId: p.id, label });
    summary.scored.push({ proposalId: p.id, label, dropPct });
  }
  return summary;
}
