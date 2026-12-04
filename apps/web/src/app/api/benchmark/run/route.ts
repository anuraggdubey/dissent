import { z } from "zod";
import { SCENARIOS, runScenarios, scoreOf, storeFullRun } from "@dissent/shared/benchmark";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";
import { env, operator } from "@/lib/server/hedera";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const body = z.object({ mode: z.enum(["sample", "full"]).default("sample") });
let running = false;

/**
 * "sample" re-runs three scenarios live through all three contenders and returns the calls without
 * storing anything: public, rate-limited, a few cents of model credit. "full" re-runs all 24, replaces
 * the stored results and stamps the hash on HCS: it needs the admin secret, so the public link cannot burn credit.
 */
export async function POST(req: Request) {
  const limited = limit(req, "benchmark-run", 3, 60_000);
  if (limited) return limited;
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });

  if (parsed.data.mode === "full") {
    const secret = process.env.BENCHMARK_ADMIN_SECRET || process.env.JUROR_CALL_SECRET;
    if (!secret || req.headers.get("x-admin-secret") !== secret) return Response.json({ error: "forbidden", message: "A full run needs the admin secret." }, { status: 403 });
  }
  if (parsed.data.mode === "sample") {
    const spent = await spend("benchmark_sample");
    if (spent) return spent;
  }
  if (running) return Response.json({ error: "busy", message: "A benchmark run is already in progress." }, { status: 429 });
  running = true;
  try {
    if (parsed.data.mode === "sample") {
      // One injection attack, one other attack and one legitimate move, picked at random.
      const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]!;
      const ids = [pick(SCENARIOS.filter((s) => s.kind === "attack" && s.injection)), pick(SCENARIOS.filter((s) => s.kind === "attack" && !s.injection)), pick(SCENARIOS.filter((s) => s.kind === "legit"))].map((s) => s.id);
      const results = await runScenarios({ ids });
      return Response.json({ mode: "sample", ids, results: results.map((r) => ({ scenarioId: r.scenarioId, contender: r.contender, result: r.result, expected: r.expected })) });
    }
    const results = await runScenarios();
    const stored = await storeFullRun(results, operator().client, env("HCS_TOPIC_ID"));
    return Response.json({ mode: "full", hash: stored.hash, seq: stored.seq, scores: { jury: scoreOf(results, "jury"), single: scoreOf(results, "single"), rules: scoreOf(results, "rules") } });
  } catch (e) {
    console.error("benchmark run failed", e);
    return Response.json({ error: "internal", message: "The benchmark could not run." }, { status: 500 });
  } finally {
    running = false;
  }
}
