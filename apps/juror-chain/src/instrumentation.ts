// Runs once when the server starts. The Node-only work is in instrumentation-node.ts and is imported only for the
// Node runtime, which is Next's documented way to keep Node APIs out of the Edge bundle.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { loadRootEnv } = await import("./instrumentation-node");
    loadRootEnv();
  }
}
