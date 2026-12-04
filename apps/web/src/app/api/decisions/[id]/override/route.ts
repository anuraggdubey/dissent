import { z } from "zod";
import { DecisionError, overrideDecision } from "@/lib/server/orchestrator";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const body = z.object({
  action: z.enum(["approve", "cancel"]),
  demo: z.boolean().optional(),
  signature: z.string().regex(/^(0x)?[0-9a-fA-F]{128,132}$/).optional(),
  signedAt: z.number().int().positive().optional(),
});

/** The owner's override. Needs the owner's signature, or demo mode where the server signs with the demo owner key. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = limit(req, "override", 20, 60_000);
  if (limited) return limited;
  const spent = await spend("override");
  if (spent) return spent;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "invalid_id" }, { status: 400 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });
  try {
    return Response.json(await overrideDecision(id, parsed.data.action, parsed.data));
  } catch (e) {
    if (e instanceof DecisionError) return Response.json({ error: e.code, message: e.message }, { status: e.status });
    console.error("override failed", e);
    return Response.json({ error: "internal", message: "The override failed." }, { status: 500 });
  }
}
