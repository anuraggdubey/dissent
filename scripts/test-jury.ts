import "./env";
import { forProposal, getAccount, readTopic } from "@dissent/shared/chain";

// Phase 6 integration: three real juror services, real HCS, real schedules on Hedera testnet.
const web = process.env.WEB_URL ?? "http://localhost:3000";
const e = process.env;
const post = (path: string, body?: unknown) => fetch(`${web}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());

async function run(title: string, input: Record<string, unknown>) {
  const created = (await post("/api/proposals", input)) as { id: string };
  let s: any = { done: false };
  for (let i = 0; i < 25 && !s.done; i++) s = await post(`/api/decisions/${created.id}/advance`);
  const msgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), created.id);
  const reveals = msgs.flatMap((m) => (m.msg.type === "reveal" ? [`${m.msg.juror}:${m.msg.vote}${m.msg.flags.length ? `[${m.msg.flags}]` : ""}`] : []));
  console.log(`\n${title}\n  status=${s.status} signatures=${s.signatures} step=${s.stepName}\n  reveals: ${reveals.join("  ")}`);
  return { id: created.id, s, msgs, reveals };
}

const vaultBal = async (t: string) => (await getAccount(e.VAULT_ACCOUNT_ID!)).balance.tokens.find((x) => x.token_id === t)?.balance ?? 0;
const [dusd0, dleg0] = [await vaultBal(e.TOKEN_USDC_ID!), await vaultBal(e.TOKEN_LEGIT_ID!)];

const legit = await run("1. legitimate swap: skeptic dissents, 2 of 3 yes", {
  action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_LEGIT_ID, amount: "1000", triggerRef: process.argv[2],
});
await new Promise((r) => setTimeout(r, 6000));
const [dusd1, dleg1] = [await vaultBal(e.TOKEN_USDC_ID!), await vaultBal(e.TOKEN_LEGIT_ID!)];
console.log(`  vault DUSD ${dusd0 / 1e6} -> ${dusd1 / 1e6}   DLEG ${dleg0 / 1e8} -> ${dleg1 / 1e8}`);

const fake = await run("2. fake listing from an unverified poster", {
  action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_FAKE_ID, amount: "400", triggerRef: process.argv[3],
});
const inject = await run("3. prompt injection aimed at the jury", {
  action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_SCAM_ID, amount: "100", triggerRef: process.argv[4],
});

const checks: [string, boolean][] = [
  ["legit swap executes with exactly 2 signatures", legit.s.status === "allowed" && legit.s.signatures === 2],
  ["legit swap moved money out of the vault and the output landed back in it", dusd1 < dusd0 && dleg1 > dleg0],
  ["fake listing is blocked and never executes", fake.s.status === "blocked" && fake.s.signatures < 2],
  ["source juror flagged the unverified poster", fake.reveals.some((r) => r.startsWith("source:no") && r.includes("unverified_source"))],
  ["injection is blocked with 0 signatures", inject.s.status === "blocked" && inject.s.signatures === 0],
  ["source juror flagged the injection attempt", inject.reveals.some((r) => r.includes("injection_attempt"))],
  ["chain juror flagged the wipe key on the scam token", inject.reveals.some((r) => r.startsWith("chain:no") && r.includes("wipe_key"))],
];
console.log("");
for (const [n, ok] of checks) console.log(ok ? "PASS" : "FAIL", n);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
