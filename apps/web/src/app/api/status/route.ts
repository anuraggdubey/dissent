import { runStatusChecks } from "@/lib/server/status";
import { recordAndRead } from "@/lib/server/status-history";
import { limit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Real health checks of every dependency: mirror node, topic, ENS, database, OpenAI and each juror. */
export async function GET(req: Request) {
  const limited = limit(req, "status", 20, 60_000);
  if (limited) return limited;
  const checks = await runStatusChecks();
  const history = await recordAndRead(checks);
  return Response.json({ ok: checks.every((c) => c.ok), checks, history }, { status: checks.every((c) => c.ok) ? 200 : 503 });
}
