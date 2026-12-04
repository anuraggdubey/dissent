// Loads the shared root .env.local inside the Node server process (route handlers do not inherit
// next.config.ts env). Uses process.getBuiltinModule so Turbopack's Edge runtime bundle never sees
// static `node:*` or `@next/env` imports.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const getBuiltin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (typeof getBuiltin !== "function") return;
  const path = getBuiltin("path") as { resolve: (...parts: string[]) => string } | undefined;
  const fs = getBuiltin("fs") as { existsSync: (p: string) => boolean; readFileSync: (p: string, enc: "utf8") => string } | undefined;
  if (!path || !fs) return;

  const envPath = path.resolve(process.cwd(), "../..", ".env.local");
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}
