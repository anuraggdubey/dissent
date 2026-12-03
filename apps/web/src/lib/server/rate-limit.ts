// Fixed-window limiter, per instance. On Vercel each warm instance keeps its own counters, which is
// enough to stop a single client burning model credit; it is not a global quota.
const hits = new Map<string, { n: number; reset: number }>();

export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}

/** Returns a 429 Response when the caller is over `max` hits in `windowMs`, otherwise null. */
export function limit(req: Request, bucket: string, max: number, windowMs: number): Response | null {
  const key = `${bucket}:${clientKey(req)}`;
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return null;
  }
  cur.n += 1;
  if (cur.n <= max) return null;
  return Response.json(
    { error: "rate_limited", retryAfterSec: Math.ceil((cur.reset - now) / 1000) },
    { status: 429, headers: { "retry-after": String(Math.ceil((cur.reset - now) / 1000)) } },
  );
}

// Keeps the map from growing without bound on a long-lived instance.
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
}, 60_000).unref?.();
