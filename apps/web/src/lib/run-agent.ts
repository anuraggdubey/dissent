// Client helper: hands a payment request to the live pipeline on /pay, which runs the agent and drives the jury while the user watches.
// Used by the Propose button and the feed page.
interface Router {
  push: (href: string) => void;
  refresh: () => void;
}

export async function runAgent(body: { scene?: "legit" | "fake" | "injection"; postId?: string; demo?: boolean; bloxchain?: boolean }, _toast: unknown, router: Router) {
  const q = new URLSearchParams({ go: "1" });
  if (body.postId) q.set("post", body.postId);
  else if (body.scene) q.set("scene", body.scene);
  if (body.bloxchain) q.set("evm", "1");
  router.push(`/pay?${q.toString()}`);
}
