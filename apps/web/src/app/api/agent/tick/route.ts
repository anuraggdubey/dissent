import { z } from "zod";
import { DEMO_SCENES } from "@dissent/shared/constants";
import { runAgentTick } from "@/lib/server/agent/run";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const body = z.object({
  postId: z.string().uuid().optional(),
  /** Demo mode: the agent follows the focused post instead of judging it. Needs a postId. */
  demo: z.boolean().default(false),
  /** Also gate a Sepolia (Bloxchain) transfer with the jury's verdict. */
  bloxchain: z.boolean().default(false),
  /** One of the three demo scenes; picks the post and turns demo mode on. */
  scene: z.enum(Object.keys(DEMO_SCENES) as [keyof typeof DEMO_SCENES, ...(keyof typeof DEMO_SCENES)[]]).optional(),
});

/**
 * One turn of the trading agent. It reads the market and the feed, and may ask the jury for a move.
 * The caller then advances the returned decision, exactly like a proposal made by hand.
 */
export async function POST(req: Request) {
  const limited = limit(req, "agent-tick", 6, 60_000);
  if (limited) return limited;
  const spent = await spend("tick");
  if (spent) return spent;

  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });
  if (parsed.data.demo && !parsed.data.postId && !parsed.data.scene) return Response.json({ error: "invalid_body", message: "demo mode needs a postId or a scene" }, { status: 400 });

  try {
    const result = await runAgentTick(parsed.data);
    const status = result.ran ? 200 : result.refused === "busy" ? 429 : result.refused === "no_post" ? 404 : 503;
    return Response.json(result, { status });
  } catch (e) {
    console.error("agent tick failed", e);
    return Response.json({ error: "internal", message: "The agent could not complete its tick." }, { status: 500 });
  }
}
