import { DecisionError, advance } from "@/lib/server/orchestrator";
import { limit } from "@/lib/server/rate-limit";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Runs the next incomplete step. The decision page calls this in a loop until `done` is true. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = limit(req, "advance", 90, 60_000);
  if (limited) return limited;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "invalid_id" }, { status: 400 });
  try {
    return Response.json(await advance(id));
  } catch (e) {
    if (e instanceof DecisionError) return Response.json({ error: e.code, message: e.message }, { status: e.status });
    console.error("advance failed", e);
    return Response.json({ error: "internal", message: "Step failed. Call advance again to resume." }, { status: 500 });
  }
}
