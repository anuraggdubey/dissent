import { sql } from "drizzle-orm";
import { getDb } from "@dissent/shared/db";
import type { StatusCheck } from "../types";

// Every status run leaves one row per check, so the bars on the status page are what actually happened, not a mock-up.
// Runs closer together than MIN_GAP_MS count as one, so a reload loop cannot flood the table.
const MIN_GAP_MS = 8_000;
const KEEP = 15;
let ready = false;

async function ensure() {
  if (ready) return;
  await getDb().execute(sql`CREATE TABLE IF NOT EXISTS status_samples (id bigserial PRIMARY KEY, check_id text NOT NULL, ok boolean NOT NULL, latency_ms integer NOT NULL, at timestamptz NOT NULL DEFAULT now())`);
  await getDb().execute(sql`CREATE INDEX IF NOT EXISTS status_samples_check_time ON status_samples (check_id, at)`);
  ready = true;
}

export interface Sample {
  ok: boolean;
  at: string;
}

type Rows = { rows?: Record<string, unknown>[] } & Record<string, unknown>[];
const rowsOf = (r: unknown) => ((r as Rows).rows ?? (r as Rows)) as Record<string, unknown>[];

/** Stores this run (if the last one is old enough) and returns the latest samples per check. Never throws: history is a bonus. */
export async function recordAndRead(checks: StatusCheck[]): Promise<Record<string, Sample[]>> {
  try {
    await ensure();
    const db = getDb();
    const last = rowsOf(await db.execute(sql`SELECT extract(epoch from max(at))::float8 AS t FROM status_samples`))[0]?.t as number | null | undefined;
    if (!last || Date.now() - last * 1000 > MIN_GAP_MS) {
      for (const c of checks) await db.execute(sql`INSERT INTO status_samples (check_id, ok, latency_ms) VALUES (${c.id}, ${c.ok}, ${c.latencyMs})`);
      await db.execute(sql`DELETE FROM status_samples WHERE at < now() - interval '30 days'`);
    }
    const out: Record<string, Sample[]> = {};
    for (const c of checks) {
      const r = rowsOf(await db.execute(sql`SELECT ok, at FROM status_samples WHERE check_id = ${c.id} ORDER BY at DESC LIMIT ${KEEP}`));
      out[c.id] = r.map((x) => ({ ok: Boolean(x.ok), at: new Date(x.at as string).toISOString() })).reverse();
    }
    return out;
  } catch {
    return {};
  }
}
