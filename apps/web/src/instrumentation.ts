import path from "node:path";

// Route handlers run in a worker that does not inherit what next.config.ts loaded, so the shared
// root .env.local is loaded again here, inside the server process, before any request.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(path.resolve(process.cwd(), "../.."));
}
