import "./env";
import { forProposal, readTopic } from "@dissent/shared/chain";

// Step 99, live: a juror that never answers. Stop the skeptic (port 3003) before running this.
// Expected, and safe: the decision gives up on it after the 150 second grace, the jurors that are up do not reveal
// without all three commits, so nobody signs and the money does not move. A silent juror is a no, and a veto.
const web = "http://localhost:3000";
const e = process.env;
const call = async (path: string, body?: unknown) => {
  const r = await fetch(`${web}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return (await r.json()) as any;
};
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

const down = await fetch(`${e.JUROR_SKEPTIC_URL}/api/health`, { signal: AbortSignal.timeout(4000) }).then(() => false, () => true);
if (!down) {
  console.log("the skeptic juror is still running; stop it first (port 3003)");
  process.exit(2);
}
const posts = (await (await fetch(`${web}/api/feed`)).json()).posts as { id: string; author: string }[];
const created = await call("/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_LEGIT_ID, amount: "100", minOut: "1", triggerRef: posts.find((p) => p.author === "hedera-research.eth")?.id });
const started = Date.now();
let s: any = {};
for (let i = 0; i < 200 && !s.done; i++) s = await call(`/api/decisions/${created.id}/advance`);
const secs = Math.round((Date.now() - started) / 1000);
const msgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), created.id);
const has = (t: string, j: string) => msgs.some((m) => m.msg.type === t && (m.msg as { juror?: string }).juror === j);
console.log(`decision ${s.status} after ${secs}s with ${s.signatures} signatures`);
check("the decision still finishes: the silent juror cannot hang it", s.done === true);
check("it waited out the 150 second grace before giving up", secs >= 140);
check("the silent juror has no commit on the topic", !has("commit", "skeptic"));
check("the two jurors that were up did commit", has("commit", "chain") && has("commit", "source"));
check("nobody revealed or signed without all three commits", !has("reveal", "chain") && !has("reveal", "source") && s.signatures === 0);
check("the money did not move", s.status === "blocked" && !s.executedTx);
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
