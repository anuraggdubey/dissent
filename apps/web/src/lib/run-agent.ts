// Client helper: runs the trading agent once, then drives the jury to the end the same way the decision page does.
// Used by the Propose button and the feed page.
type Toast = (message: string, kind?: "success" | "error" | "info") => void;
interface Router {
  push: (href: string) => void;
  refresh: () => void;
}
interface Tick {
  proposed?: boolean;
  summary?: string;
  decisionId?: string;
  path?: "petty" | "jury";
  error?: string;
}
interface Advance {
  done?: boolean;
  status?: string;
  signatures?: number;
}

const post = (url: string, body?: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

export async function runAgent(body: { scene?: "legit" | "fake" | "injection"; postId?: string; demo?: boolean; bloxchain?: boolean }, toast: Toast, router: Router) {
  try {
    toast("The agent is reading the market and the feed", "info");
    const res = await post("/api/agent/tick", body);
    const tick = (await res.json()) as Tick;
    if (!res.ok || !tick.proposed || !tick.decisionId) return toast(tick.error ?? tick.summary ?? "The agent did not propose a move", "error");
    if (tick.path === "petty") {
      toast(tick.summary ?? "Petty cash swap executed", "success");
      return router.push(`/decision/${tick.decisionId}`);
    }
    toast(`${tick.summary} The jury is voting`, "info");
    let state: Advance = {};
    for (let i = 0; i < 40 && !state.done; i++) {
      state = (await (await post(`/api/decisions/${tick.decisionId}/advance`)).json()) as Advance;
      if (!state.done) await new Promise((r) => setTimeout(r, 1500));
    }
    toast(state.done ? `Decision ${state.status} with ${state.signatures} juror signature${state.signatures === 1 ? "" : "s"}` : "The jury is still working; check back shortly", state.status === "allowed" ? "success" : "error");
    if (state.done) router.push(`/decision/${tick.decisionId}`);
  } catch {
    toast("Could not reach the agent", "error");
  } finally {
    router.refresh();
  }
}
