import "./env";
import { forProposal, readTopic } from "@dissent/shared/chain";
import { bloxEnv, requestStatus, tokenBalance } from "@dissent/shared/bloxchain";
import { getDb, executions } from "@dissent/shared/db";
import { replayDecision } from "@dissent/shared/verify";
import { eq } from "drizzle-orm";

// Steps 147 to 151, end to end: one decision, two venues. The jury decides on Hedera; the relay reads the sealed votes
// from the topic and approves or cancels the Sepolia request. Needs the web app and the three jurors running.
const web = "http://localhost:3000";
const e = process.env;
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${web}${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: (await r.json().catch(() => ({}))) as any };
};
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));
const until = async (fn: () => Promise<boolean>, ms = 90_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 4000));
  }
  return false;
};
const to = e.BLOXCHAIN_RECIPIENT as `0x${string}`;
const { account } = bloxEnv();

async function venue(title: string, body: Record<string, unknown>) {
  const before = { acct: await tokenBalance(account), to: await tokenBalance(to) };
  const created = await call("POST", "/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, bloxchain: true, ...body });
  const id = created.json.id as string;
  let s: any = {};
  for (let i = 0; i < 40 && !s.done; i++) s = (await call("POST", `/api/decisions/${id}/advance`)).json;
  // the relay settles at the end of the decision; poll until the execution row exists
  const settled = await until(async () => (await getDb().select().from(executions).where(eq(executions.proposalId, id))).some((x) => x.kind === "bloxchain_approve" || x.kind === "bloxchain_cancel"));
  const rows = await getDb().select().from(executions).where(eq(executions.proposalId, id));
  const row = rows.find((x) => x.kind === "bloxchain_approve" || x.kind === "bloxchain_cancel");
  const state = (await call("GET", `/api/decisions/${id}`)).json;
  const msgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), id);
  console.log(`\n${title}: jury ${s.status}, ${s.signatures} signatures, relay ${row?.kind ?? "nothing"} ${row?.txId ?? ""}`);
  return { id, s, settled, row, state, msgs, before };
}

// 1. A move the jury should block: the Sepolia request must be cancelled and nothing moves.
const bad = await venue("blocked move", { tokenOut: e.TOKEN_SCAM_ID, amount: "5", minOut: "0.1" });
check("the jury blocks it", bad.s.status === "blocked");
check("the relay cancelled the Sepolia request", bad.settled && bad.row?.kind === "bloxchain_cancel");
check("Bloxchain shows the request cancelled and the balances untouched", (await until(async () => (await requestStatus(BigInt(bad.state.evm?.requestId ?? 0))) === 4)) && (await tokenBalance(to)) === bad.before.to);

// 2. A move the jury should allow: the relay approves and 5 mUSDC moves.
const posts = (await call("GET", "/api/feed")).json.posts as { id: string; author: string }[];
const good = await venue("allowed move", { tokenOut: e.TOKEN_LEGIT_ID, amount: "200", minOut: "1", triggerRef: posts.find((p) => p.author === "hedera-research.eth")?.id });
if (good.s.status === "allowed") {
  check("the relay approved the Sepolia request", good.settled && good.row?.kind === "bloxchain_approve");
  check("5 mUSDC moved out of the governed account", await until(async () => (await tokenBalance(to)) === good.before.to + 5_000_000n));
} else {
  console.log("note: the jury blocked the legit move this time (models vary), so the relay cancelled it");
  check("the relay followed the jury and cancelled", good.settled && good.row?.kind === "bloxchain_cancel");
}

for (const v of [bad, good]) {
  check("the topic carries the relay's outcome message", v.msgs.some((m) => m.msg.type === "outcome" && /sepolia (approved|cancelled)/.test(m.msg.label)));
  check("the decision API links both Sepolia transactions", !!v.state.evm?.requestTx && !!v.state.evm?.settled?.tx);
  check("the decision still verifies clean in replay", (await replayDecision(v.id))?.mismatches === 0);
}
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
