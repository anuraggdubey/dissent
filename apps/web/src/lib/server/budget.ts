import { sql } from "drizzle-orm";
import { getDb } from "@dissent/shared/db";

// A global, database-backed spend limit. The per-IP limiter in rate-limit.ts lives in one instance's memory, which on
// serverless is not a real cap. This one counts across every instance, so a public demo cannot be made to burn model
// credit, Hedera fees or testnet funds faster than the numbers below, however many clients or instances there are.
let ready = false;

async function ensure() {
  if (ready) return;
  await getDb().execute(sql`CREATE TABLE IF NOT EXISTS usage_events (id bigserial PRIMARY KEY, kind text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`);
  await getDb().execute(sql`CREATE INDEX IF NOT EXISTS usage_events_kind_time ON usage_events (kind, created_at)`);
  ready = true;
}

/** Per hour, across everyone. Tuned for a public demo; raise them for a private one. */
export const BUDGETS = { proposal: 40, tick: 30, verdict: 30, benchmark_sample: 30, feed_post: 150, override: 30, score: 10 } as const;
export type BudgetKind = keyof typeof BUDGETS;

/** Spends one unit of the hourly budget, or returns a 429 Response when it is used up. Fails closed if the database is unreachable. */
export async function spend(kind: BudgetKind): Promise<Response | null> {
  try {
    await ensure();
    const db = getDb();
    const res = (await db.execute(sql`SELECT count(*)::int AS n FROM usage_events WHERE kind = ${kind} AND created_at > now() - interval '1 hour'`)) as unknown as { rows?: { n: number }[] } & { n: number }[];
    const n = (res.rows ?? res)[0]?.n ?? 0;
    if (n >= BUDGETS[kind]) return Response.json({ error: "budget_exhausted", message: `The public demo has used its hourly allowance for this action (${BUDGETS[kind]} per hour). Try again later.` }, { status: 429, headers: { "retry-after": "600" } });
    await db.execute(sql`INSERT INTO usage_events (kind) VALUES (${kind})`);
    return null;
  } catch {
    return Response.json({ error: "unavailable", message: "Could not check the usage allowance, so the action was refused." }, { status: 503 });
  }
}
