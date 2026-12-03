import "./env";
import { buildMove, createSchedule, deleteSchedule, verifySchedule } from "@dissent/shared/chain";
import type { Proposal } from "@dissent/shared";
import { operatorClient, ecdsaKey } from "./lib/hedera";

// Schedule integrity (step 100): a juror signs only a schedule that matches the HCS proposal.
const client = operatorClient();
const key = ecdsaKey("HEDERA_OPERATOR_KEY");
const e = process.env;
const base: Proposal = {
  vault: e.VAULT_ACCOUNT_ID!, action: "swap", tokenIn: e.TOKEN_USDC_ID!, tokenOut: e.TOKEN_LEGIT_ID!, amount: "5000", structuredClaim: {},
};
const id = "11111111-2222-3333-4444-555555555555";
const move = await buildMove({ ...base, minOut: undefined }, { router: e.SAUCERSWAP_ROUTER_ID! });
const { scheduleId } = await createSchedule(client, move, { memo: `dissent ${id}`, adminKey: key, payer: base.vault });
await new Promise((r) => setTimeout(r, 6000));

const cases: [string, Proposal, boolean][] = [
  ["matching proposal", base, true],
  ["different amount", { ...base, amount: "5001" }, false],
  ["different output token", { ...base, tokenOut: e.TOKEN_SCAM_ID! }, false],
  ["different vault", { ...base, vault: "0.0.2" }, false],
  ["different action", { ...base, action: "transfer", recipient: "0.0.2" }, false],
];
let bad = 0;
for (const [name, p, want] of cases) {
  const r = await verifySchedule(scheduleId, id, p, e.SAUCERSWAP_ROUTER_ID!);
  const pass = r.ok === want;
  if (!pass) bad++;
  console.log(pass ? "PASS" : "FAIL", name, r.ok ? "" : `-> ${r.reasons[0]}`);
}
const wrongMemo = await verifySchedule(scheduleId, "99999999-0000-0000-0000-000000000000", base, e.SAUCERSWAP_ROUTER_ID!);
console.log(!wrongMemo.ok ? "PASS" : "FAIL", "memo for another proposal ->", wrongMemo.reasons[0]);
await deleteSchedule(client, scheduleId, key);
client.close();
process.exit(bad || wrongMemo.ok ? 1 : 0);
