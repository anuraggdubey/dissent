import { desc } from "drizzle-orm";
import { checkDrift, mirrorBase, readJuror, readVaultRules } from "@dissent/shared/chain";
import { getDb, proposals } from "@dissent/shared/db";

export interface Site {
  vaultName: string;
  vaultAccount: string;
  topicId: string;
  latestDecisionId: string | null;
  latestSeq: number | null;
  driftOk: boolean | null;
}

let cache: { at: number; site: Site } | null = null;

/** What the nav, rail and footer need. Everything comes from env, the database, the mirror node and ENS; short-cached. */
export async function getSite(): Promise<Site> {
  if (cache && Date.now() - cache.at < 20_000) return cache.site;
  const vaultName = `vault.${process.env.ENS_PARENT_NAME ?? "dissent.eth"}`;
  const topicId = process.env.HCS_TOPIC_ID ?? "";
  const [latest, seq, drift] = await Promise.all([
    getDb().select({ id: proposals.id }).from(proposals).orderBy(desc(proposals.createdAt)).limit(1).catch(() => []),
    topicId
      ? fetch(`${mirrorBase()}/topics/${topicId}/messages?limit=1&order=desc`, { cache: "no-store", signal: AbortSignal.timeout(4000) })
          .then(async (r) => ((await r.json()) as { messages?: { sequence_number: number }[] }).messages?.[0]?.sequence_number ?? null)
          .catch(() => null)
      : null,
    (async () => {
      const rules = await readVaultRules(vaultName);
      return (await checkDrift(rules, await Promise.all(rules.jurors.map(readJuror)))).ok;
    })().catch(() => null),
  ]);
  const site: Site = { vaultName, vaultAccount: process.env.VAULT_ACCOUNT_ID ?? "", topicId, latestDecisionId: latest[0]?.id ?? null, latestSeq: seq, driftOk: drift };
  cache = { at: Date.now(), site };
  return site;
}
