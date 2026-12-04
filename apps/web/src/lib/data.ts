// The only module pages import data from. Today it reads the mock layer; later each function
// calls the real backend (Neon, Hedera mirror node, ENS) and the mock layer is deleted.
import { benchmark, decisions, feed, feedPresets, jurors, replayFor, statusChecks, vault } from "./mock";
import { SCENARIOS } from "@dissent/shared/benchmark";
import { jurorRecord, loadBenchmark } from "@dissent/shared/benchmark";
import { isDecisionId, realDecision, realDecisions, realReplay } from "./server/real";
import type { BenchmarkScenario, Decision, FeedPost, Juror, ReplayEvent, StatusCheck, Vault } from "./types";

const lag = () => new Promise((r) => setTimeout(r, 0));

export async function getVault(name: string): Promise<Vault | null> {
  await lag();
  return name === vault.name ? vault : null;
}
export async function getDefaultVaultName(): Promise<string> {
  return vault.name;
}
// Real decisions (UUIDs from the database and Hedera) come first. The mock decisions stay until the
// mock layer is removed in phase 13.
export async function listDecisions(vaultName?: string): Promise<Decision[]> {
  await lag();
  const real = vaultName ? await realDecisions(vaultName).catch(() => []) : [];
  return [...real, ...decisions.filter((d) => !vaultName || d.vaultName === vaultName)];
}
export async function getDecision(id: string): Promise<Decision | null> {
  await lag();
  if (isDecisionId(id)) return realDecision(id).catch(() => null);
  return decisions.find((d) => d.id === id) ?? null;
}
export async function getReplay(id: string): Promise<{ decision: Decision; events: ReplayEvent[]; verify?: { topic: string; mirror: string; proposalId: string } } | null> {
  if (isDecisionId(id)) return realReplay(id).catch(() => null);
  const decision = await getDecision(id);
  return decision ? { decision, events: replayFor(decision) } : null;
}
// Real benchmark and live counts replace the invented ones once any exist.
async function withRealStats(j: Juror): Promise<Juror> {
  const rec = await jurorRecord(j.role).catch(() => null);
  if (!rec || (rec.benchmark.votes === 0 && rec.live.votes === 0)) return j;
  return { ...j, stats: [{ source: "benchmark", ...rec.benchmark }, { source: "live", ...rec.live }] };
}
export async function listJurors(): Promise<Juror[]> {
  await lag();
  return Promise.all(jurors.map(withRealStats));
}
export async function getJuror(name: string): Promise<{ juror: Juror; votes: { decision: Decision; vote: Decision["votes"][number] }[] } | null> {
  await lag();
  const base = jurors.find((j) => j.name === name);
  if (!base) return null;
  const juror = await withRealStats(base);
  const real = await realDecisions(vault.name).catch(() => []);
  const votes = [...real, ...decisions].flatMap((decision) => decision.votes.filter((x) => x.juror === name).map((vote) => ({ decision, vote })));
  return { juror, votes };
}
// The stored full run when there is one; the invented mock numbers only until the first run.
export async function getBenchmark(): Promise<BenchmarkScenario[]> {
  const stored = await loadBenchmark().catch(() => null);
  if (!stored) return benchmark;
  const call = (id: string, c: "jury" | "single" | "rules") => stored.results[id]?.[c] ?? "block";
  return SCENARIOS.map((s) => ({ id: s.id, label: s.label, kind: s.kind, injection: s.injection, jury: call(s.id, "jury"), single: call(s.id, "single"), rules: call(s.id, "rules") }));
}
export async function getBenchmarkMeta(): Promise<{ hash: string | null; real: boolean }> {
  const stored = await loadBenchmark().catch(() => null);
  return { hash: stored?.hash ?? null, real: !!stored };
}
export async function listFeed(): Promise<FeedPost[]> {
  await lag();
  return feed;
}
export function getFeedPresets() {
  return feedPresets;
}
export async function getStatus(): Promise<StatusCheck[]> {
  await lag();
  return statusChecks;
}
