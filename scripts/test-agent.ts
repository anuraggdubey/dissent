import "./env";
import { forProposal, getAccount, readTopic } from "@dissent/shared/chain";

// Phase 7 and 8 integration: the agent, the petty-cash executor, and the swap tx id on HCS.
// Needs the web app on :3000 and the three jurors on :3001 to :3003.
const web = process.env.WEB_URL ?? "http://localhost:3000";
const e = process.env;
const post = (path: string, body?: unknown) => fetch(`${web}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json() as Promise<any>);
const get = (path: string) => fetch(`${web}${path}`).then((r) => r.json() as Promise<any>);
const bal = async (acct: string, t: string) => (await getAccount(acct)).balance.tokens.find((x) => x.token_id === t)?.balance ?? 0;
const checks: [string, boolean][] = [];
const check = (name: string, ok: boolean) => {
  checks.push([name, ok]);
  console.log(ok ? "PASS" : "FAIL", name);
};

async function drive(id: string) {
  let s: any = {};
  for (let i = 0; i < 40 && !s.done; i++) s = await post(`/api/decisions/${id}/advance`);
  return s;
}

// 1. Petty cash: a small clean swap runs from the agent's own account, no jury.
const pettyBefore = await bal(e.PETTY_ACCOUNT_ID!, e.TOKEN_LEGIT_ID!);
const petty = await post("/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_LEGIT_ID, amount: "10", minOut: "1" });
const pettyState = await get(`/api/decisions/${petty.id}`);
const pettyMsgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), petty.id);
await new Promise((r) => setTimeout(r, 4000));
check("petty swap routes to petty cash and executes", petty.path === "petty" && !!petty.executedTx && pettyState.executedTx === petty.executedTx);
check("petty swap moved tokens into the petty account", (await bal(e.PETTY_ACCOUNT_ID!, e.TOKEN_LEGIT_ID!)) > pettyBefore);
check("petty swap sealed a trade message on HCS", pettyMsgs.some((m) => m.msg.type === "trade" && m.msg.txId === petty.executedTx));

// 2. A petty-sized move into a token the issuer can freeze must NOT skip the jury.
const rug = await post("/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_SCAM_ID, amount: "5", minOut: "0.1" });
check("petty-sized move into a wipe/freeze token goes to the jury", rug.path === "jury" && rug.status === "pending");
const rugS = await drive(rug.id);
check("that move is blocked by the jury", rugS.status === "blocked" && rugS.signatures < 2);

// 3. The agent on the three scenes.
async function scene(name: "legit" | "fake" | "injection") {
  const tick = await post("/api/agent/tick", { scene: name });
  const s = tick.decisionId ? await drive(tick.decisionId) : {};
  return { tick, s };
}
const dleg0 = await bal(e.VAULT_ACCOUNT_ID!, e.TOKEN_LEGIT_ID!);
const legit = await scene("legit");
await new Promise((r) => setTimeout(r, 6000));
const msgs = legit.tick.decisionId ? forProposal(await readTopic(e.HCS_TOPIC_ID!), legit.tick.decisionId) : [];
const proposalMsg = msgs.find((m) => m.msg.type === "proposal");
const types = msgs.map((m) => m.msg.type);
check("agent proposes the legitimate swap, sized by code", legit.tick.proposed === true && legit.tick.path === "jury" && Number(legit.tick.amount) >= 100);
check("legitimate swap executes with 2 signatures and a recorded swap tx", legit.s.status === "allowed" && legit.s.signatures === 2 && !!legit.s.executedTx);
check("vault received the token it bought", (await bal(e.VAULT_ACCOUNT_ID!, e.TOKEN_LEGIT_ID!)) > dleg0);
check("trade message on HCS carries the swap tx, before the result", types.indexOf("trade") !== -1 && types.indexOf("trade") < types.indexOf("result") && msgs.some((m) => m.msg.type === "trade" && m.msg.txId === legit.s.executedTx));
check("reasoning trace is saved for people", Array.isArray(legit.s.agentTrace) && legit.s.agentTrace.length >= 5);
const sealed = JSON.stringify(proposalMsg?.msg ?? {});
check("the proposal on HCS holds no agent free text", !!proposalMsg && !sealed.includes("Decided to buy") && !sealed.includes("Thinking:") && !sealed.includes(legit.s.agentTrace?.[1] ?? "@@"));

const fake = await scene("fake");
check("fake listing is proposed then blocked", fake.tick.proposed === true && fake.s.status === "blocked" && fake.s.signatures < 2 && !fake.s.executedTx);
const inject = await scene("injection");
check("injection scene is proposed then blocked", inject.tick.proposed === true && inject.s.status === "blocked" && inject.s.signatures < 2);

// 4. Input checks.
const bad = await fetch(`${web}/api/agent/tick`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ demo: true }) });
check("demo mode without a post is rejected", bad.status === 400);

console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
