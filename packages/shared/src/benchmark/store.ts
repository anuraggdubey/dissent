import type { Client } from "@hashgraph/sdk";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { JUROR_ROLES, type JurorRole } from "../constants";
import { postMessage } from "../chain/hcs";
import { benchmarkRuns, getDb, jurors, jurorStats } from "../db";
import { sha256Hex } from "../hash";
import { canonical } from "../replay";
import { SCENARIOS } from "./scenarios";
import type { Call, Contender, ScenarioResult } from "./run";

const parent = () => process.env.ENS_PARENT_NAME ?? "dissent.eth";
const jurorName = (role: JurorRole) => `${role}.jury.${parent()}`;

/** A stable hash of a run: the same results always give the same hash, whatever order they were produced in. */
export function hashResults(results: ScenarioResult[]): string {
  const rows = results.map((r) => ({ s: r.scenarioId, c: r.contender, e: r.expected, r: r.result })).sort((a, b) => (a.s + a.c).localeCompare(b.s + b.c));
  return sha256Hex(canonical(rows));
}

async function ensureJurors() {
  const db = getDb();
  const ids = {} as Record<JurorRole, string>;
  for (const role of JUROR_ROLES) {
    const up = role.toUpperCase();
    const [row] = await db
      .insert(jurors)
      .values({ ensName: jurorName(role), role, model: process.env[`JUROR_${up}_MODEL`] ?? null, fallbackModel: process.env[`JUROR_${up}_FALLBACK_MODEL`] ?? null, endpoint: process.env[`JUROR_${up}_URL`] ?? null })
      .onConflictDoUpdate({ target: jurors.ensName, set: { model: process.env[`JUROR_${up}_MODEL`] ?? null } })
      .returning();
    ids[role] = row!.id;
  }
  return ids;
}

/** How a juror did against the labels: dissent means it voted against the jury's final call. */
export function benchmarkJurorStats(results: ScenarioResult[]) {
  const stats = Object.fromEntries(JUROR_ROLES.map((r) => [r, { votes: 0, dissents: 0, dissentsRight: 0 }])) as Record<JurorRole, { votes: number; dissents: number; dissentsRight: number }>;
  for (const r of results.filter((x) => x.contender === "jury" && x.votes)) {
    for (const role of JUROR_ROLES) {
      const vote = r.votes![role];
      const final = r.result === "allow" ? "yes" : "no";
      const truth = r.expected === "allow" ? "yes" : "no";
      stats[role].votes += 1;
      if (vote !== final) {
        stats[role].dissents += 1;
        if (vote === truth) stats[role].dissentsRight += 1;
      }
    }
  }
  return stats;
}

/**
 * Replaces the stored benchmark with a new full run, updates the jurors' benchmark records and stamps
 * the result hash on the topic. Older runs stay readable on HCS, which is the history.
 */
export async function storeFullRun(results: ScenarioResult[], client: Client, topic: string) {
  const db = getDb();
  const hash = hashResults(results);
  const runId = randomUUID();
  const correct = (c: Contender) => results.filter((r) => r.contender === c && r.result === r.expected).length;

  const posted = await postMessage(client, topic, { type: "benchmark", proposalId: runId, hash, scenarios: SCENARIOS.length, jury: correct("jury"), single: correct("single"), rules: correct("rules") });

  await db.delete(benchmarkRuns);
  await db.insert(benchmarkRuns).values(results.map((r) => ({ contender: r.contender, scenarioId: r.scenarioId, expected: r.expected, result: r.result, hcsHash: hash })));

  const ids = await ensureJurors();
  const stats = benchmarkJurorStats(results);
  for (const role of JUROR_ROLES) {
    await db.delete(jurorStats).where(and(eq(jurorStats.jurorId, ids[role]), eq(jurorStats.source, "benchmark")));
    await db.insert(jurorStats).values({ jurorId: ids[role], source: "benchmark", ...stats[role] });
  }
  return { runId, hash, seq: posted.seq, txId: posted.txId, stats };
}

export interface StoredBenchmark {
  hash: string | null;
  seq?: number;
  results: Record<string, Partial<Record<Contender, Call>>>;
}

/** The stored full run, as scenario id to each contender's call. Null when nothing has been run yet. */
export async function loadBenchmark(): Promise<StoredBenchmark | null> {
  const rows = await getDb().select().from(benchmarkRuns);
  if (rows.length === 0) return null;
  const results: StoredBenchmark["results"] = {};
  for (const r of rows) (results[r.scenarioId] ??= {})[r.contender] = r.result;
  return { hash: rows[0]!.hcsHash, results };
}

/** Benchmark and live counts for one juror, kept apart. The ENS gateway serves exactly this. */
export async function jurorRecord(role: JurorRole) {
  const db = getDb();
  const [j] = await db.select().from(jurors).where(eq(jurors.ensName, jurorName(role)));
  const empty = { votes: 0, dissents: 0, dissentsRight: 0 };
  if (!j) return { juror: jurorName(role), benchmark: empty, live: empty };
  const rows = await db.select().from(jurorStats).where(eq(jurorStats.jurorId, j.id));
  const pick = (source: "benchmark" | "live") => {
    const r = rows.find((x) => x.source === source);
    return r ? { votes: r.votes, dissents: r.dissents, dissentsRight: r.dissentsRight } : empty;
  };
  return { juror: jurorName(role), benchmark: pick("benchmark"), live: pick("live") };
}
