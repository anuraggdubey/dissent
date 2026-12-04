import { scoreLiveDecisions } from "@dissent/shared/benchmark";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";
import { operator } from "@/lib/server/hedera";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
let running = false;

/** Scores finished live decisions against the price move since, and updates the jurors' live counts. */
export async function POST(req: Request) {
  const limited = limit(req, "score", 3, 60_000);
  if (limited) return limited;
  const spent = await spend("score");
  if (spent) return spent;
  if (running) return Response.json({ error: "busy" }, { status: 429 });
  running = true;
  try {
    return Response.json(await scoreLiveDecisions(operator().client));
  } catch (e) {
    console.error("scoring failed", e);
    return Response.json({ error: "internal", message: "Could not score the decisions." }, { status: 500 });
  } finally {
    running = false;
  }
}
