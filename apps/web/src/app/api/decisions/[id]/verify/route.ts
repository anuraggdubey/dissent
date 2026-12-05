import { replayDecision } from "@dissent/shared/verify";
import { limit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Server-side version of the replay check: reads the decision's messages from the Hedera mirror
 * node, rebuilds each one from the database, and reports every line that differs.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = limit(req, "verify", 90, 60_000);
  if (limited) return limited;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "invalid_id" }, { status: 400 });
  try {
    const report = await replayDecision(id);
    if (!report) return Response.json({ error: "not_found", message: "No such decision." }, { status: 404 });
    return Response.json({ ok: report.mismatches === 0, ...report });
  } catch (e) {
    console.error("verify failed", e);
    return Response.json({ error: "internal", message: "Could not verify this decision." }, { status: 500 });
  }
}
