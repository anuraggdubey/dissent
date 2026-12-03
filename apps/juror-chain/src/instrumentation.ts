// Loads the shared root .env.local inside the server process (route handlers do not inherit it).
// Node-only imports stay inside the runtime check so the edge bundle never sees them.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const path = await import("node:path");
  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(path.resolve(process.cwd(), "../.."));
}
