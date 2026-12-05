// The only module pages import data from. Every function reads the real backend: Neon, the Hedera
// mirror node, ENS on Sepolia and the juror records. There is no mock layer.
import { SCENARIOS, jurorRecord, loadBenchmark } from "@dissent/shared/benchmark";
import { JUROR_ROLES, type JurorRole } from "@dissent/shared/constants";
import { readJuror, readText } from "@dissent/shared/chain";
import { FEED_PRESETS } from "./feed-presets";
import { JUROR_META, companyOf } from "./jurors";
import { isDecisionId, realDecision, realDecisions, realFeed, realReplay, realVault } from "./server/real";
import { runStatusChecks } from "./server/status";
import { recordAndRead } from "./server/status-history";
import type { BenchmarkScenario, Decision, FeedPost, Juror, ReplayEvent, StatusCheck, Vault } from "./types";

const parent = () => process.env.ENS_PARENT_NAME ?? "dissent.eth";
const vaultName = () => `vault.${parent()}`;

export async function getDefaultVaultName(): Promise<string> {
  return vaultName();
}

export async function getVault(name: string): Promise<Vault | null> {
  return name === vaultName() ? realVault(name) : null;
}

export async function listDecisions(name?: string): Promise<Decision[]> {
  return realDecisions(name ?? vaultName()).catch(() => []);
}

export async function getDecision(id: string): Promise<Decision | null> {
  return isDecisionId(id) ? realDecision(id).catch(() => null) : null;
}

export async function getReplay(id: string): Promise<{ decision: Decision; events: ReplayEvent[]; verify?: { topic: string; mirror: string; proposalId: string } } | null> {
  return isDecisionId(id) ? realReplay(id).catch(() => null) : null;
}

/** A juror from its real ENS records and real counts, plus the static description of its job. */
async function buildJuror(role: JurorRole): Promise<Juror> {
  const name = `${role}.jury.${parent()}`;
  const up = role.toUpperCase();
  const [ens, uaid, rec] = await Promise.all([readJuror(name).catch(() => null), readText(name, "dissent.uaid").catch(() => ""), jurorRecord(role).catch(() => null)]);
  const model = ens?.model || process.env[`JUROR_${up}_MODEL`] || "";
  const empty = { votes: 0, dissents: 0, dissentsRight: 0 };
  return {
    name,
    role,
    tagline: JUROR_META[role].tagline,
    sees: JUROR_META[role].sees,
    model,
    company: companyOf(model),
    accountId: ens?.hederaAccount || process.env[`JUROR_${up}_ACCOUNT_ID`] || "",
    pubkey: ens?.pubkey ?? "",
    uaid,
    endpoint: ens?.endpoint ?? "",
    stats: [
      { source: "benchmark", ...(rec?.benchmark ?? empty) },
      { source: "live", ...(rec?.live ?? empty) },
    ],
  };
}

export async function listJurors(): Promise<Juror[]> {
  return Promise.all(JUROR_ROLES.map(buildJuror));
}

export async function getJuror(name: string): Promise<{ juror: Juror; votes: { decision: Decision; vote: Decision["votes"][number] }[] } | null> {
  const role = JUROR_ROLES.find((r) => name === `${r}.jury.${parent()}`);
  if (!role) return null;
  const [juror, decisions] = await Promise.all([buildJuror(role), listDecisions()]);
  return { juror, votes: decisions.flatMap((decision) => decision.votes.filter((x) => x.juror === name).map((vote) => ({ decision, vote }))) };
}

// The stored full run. Empty until `pnpm bench` has run once.
export async function getBenchmark(): Promise<BenchmarkScenario[]> {
  const stored = await loadBenchmark().catch(() => null);
  if (!stored) return [];
  const call = (id: string, c: "jury" | "single" | "rules") => stored.results[id]?.[c] ?? "block";
  return SCENARIOS.map((s) => ({ id: s.id, label: s.label, kind: s.kind, injection: s.injection, jury: call(s.id, "jury"), single: call(s.id, "single"), rules: call(s.id, "rules") }));
}
export async function getBenchmarkMeta(): Promise<{ hash: string | null; real: boolean }> {
  const stored = await loadBenchmark().catch(() => null);
  return { hash: stored?.hash ?? null, real: !!stored };
}

export async function listFeed(): Promise<FeedPost[]> {
  return realFeed().catch(() => []);
}
export function getFeedPresets() {
  return FEED_PRESETS;
}

export async function getStatus(): Promise<StatusCheck[]> {
  return runStatusChecks();
}

/** The checks plus the recorded history that draws the bars. */
export async function getStatusWithHistory() {
  const checks = await runStatusChecks();
  return { checks, history: await recordAndRead(checks) };
}
