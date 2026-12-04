import { runStatusChecks } from "@/lib/server/status";
import { limit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Real health checks of every dependency: mirror node, topic, ENS, database, OpenAI and each juror. */
export async function GET(req: Request) {
  const limited = limit(req, "status", 20, 60_000);
  if (limited) return limited;
  const checks = await runStatusChecks();
  return Response.json({ ok: checks.every((c) => c.ok), checks }, { status: checks.every((c) => c.ok) ? 200 : 503 });
}
