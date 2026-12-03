import { DecisionError, getState } from "@/lib/server/orchestrator";
import { limit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = limit(req, "decision-get", 120, 60_000);
  if (limited) return limited;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "invalid_id" }, { status: 400 });
  try {
    return Response.json(await getState(id));
  } catch (e) {
    if (e instanceof DecisionError) return Response.json({ error: e.code, message: e.message }, { status: e.status });
    return Response.json({ error: "internal" }, { status: 500 });
  }
}
