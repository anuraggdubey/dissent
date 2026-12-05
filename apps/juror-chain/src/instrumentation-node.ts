// Node-only half of instrumentation. Loads the shared root .env.local into the server process, because route
// handlers do not inherit next.config.ts env. It lives in its own file and is imported only when the runtime is
// Node, so the Edge bundle never sees `process.cwd` or the Node built-ins.
import fs from "node:fs";
import path from "node:path";

export function loadRootEnv() {
  const envPath = path.resolve(process.cwd(), "../..", ".env.local");
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
