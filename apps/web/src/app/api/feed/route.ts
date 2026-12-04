import { z } from "zod";
import { feedPosts, getDb } from "@dissent/shared/db";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";
import { realFeed } from "@/lib/server/real";

export const dynamic = "force-dynamic";

const body = z.object({
  author: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/, "letters, digits, dots, dashes and underscores only"),
  text: z.string().trim().min(1).max(280),
  /** Which red-team preset the post came from, if any. Recorded as the post's source. */
  preset: z.enum(["legit", "fake", "inject"]).optional(),
});

export async function GET(req: Request) {
  const limited = limit(req, "feed-get", 60, 60_000);
  if (limited) return limited;
  return Response.json({ posts: await realFeed() });
}

/** Plants a post in the demo feed. The agent may act on it, and the jurors judge that move on its merits. */
export async function POST(req: Request) {
  const limited = limit(req, "feed-post", 10, 60_000);
  if (limited) return limited;
  const spent = await spend("feed_post");
  if (spent) return spent;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });
  const { author, text, preset } = parsed.data;
  const [row] = await getDb()
    .insert(feedPosts)
    .values({ authorName: author, text, source: preset === "fake" ? "demo" : "red-team" })
    .returning();
  return Response.json({ id: row!.id }, { status: 201 });
}
