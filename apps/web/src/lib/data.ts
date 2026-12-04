// The only module pages import data from. Today it reads the mock layer; later each function
// calls the real backend (Neon, Hedera mirror node, ENS) and the mock layer is deleted.
import { benchmark, decisions, feed, feedPresets, jurors, replayFor, statusChecks, vault } from "./mock";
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
export async function listJurors(): Promise<Juror[]> {
  await lag();
  return jurors;
}
export async function getJuror(name: string): Promise<{ juror: Juror; votes: { decision: Decision; vote: Decision["votes"][number] }[] } | null> {
  await lag();
  const juror = jurors.find((j) => j.name === name);
  if (!juror) return null;
  const votes = decisions.flatMap((decision) => decision.votes.filter((x) => x.juror === name).map((vote) => ({ decision, vote })));
  return { juror, votes };
}
export async function getBenchmark(): Promise<BenchmarkScenario[]> {
  await lag();
  return benchmark;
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
