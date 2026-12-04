import { DecisionError, createProposal, proposalInput } from "@/lib/server/orchestrator";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";

export const maxDuration = 60;

/** The agent submits a move. Runs steps 1 to 3 and returns the decision ID the page then advances. */
export async function POST(req: Request) {
  const limited = limit(req, "proposals", 10, 60_000);
  if (limited) return limited;
  const spent = await spend("proposal");
  if (spent) return spent;

  const body = await req.json().catch(() => null);
  const parsed = proposalInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });

  try {
    return Response.json(await createProposal(parsed.data), { status: 201 });
  } catch (e) {
    if (e instanceof DecisionError) return Response.json({ error: e.code, message: e.message, detail: e.detail }, { status: e.status });
    console.error("proposal failed", e);
    return Response.json({ error: "internal", message: "Could not create the proposal." }, { status: 500 });
  }
}
