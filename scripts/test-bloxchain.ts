import "./env";
import { bloxEnv, etherscanTx, pendingRequests, requestStatus, requestTransfer, settleRequest, tokenBalance } from "@dissent/shared/bloxchain";
import { who } from "./lib/blox";

// Step 147 to 150 on Sepolia, with the jury out of the loop: one request approved, one cancelled.
const recipient = who("BLOXCHAIN_BROADCASTER_KEY").address;
const { account } = bloxEnv();
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));
const u = (n: bigint) => n * 10n ** 6n;
// The public RPC can lag a few seconds behind a mined receipt, so each check polls.
const until = async (fn: () => Promise<boolean>, ms = 60_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 3000));
  }
  return false;
};

// Leave nothing pending from an earlier run.
for (const id of await pendingRequests()) await settleRequest(id, "cancel").then(() => console.log(`cancelled old request #${id}`)).catch(() => null);

const before = { acct: await tokenBalance(account), to: await tokenBalance(recipient) };
const a = await requestTransfer(recipient, u(5n));
console.log(`request #${a.txId} ${etherscanTx(a.hash)}`);
check("the request is held pending and nothing moved", await until(async () => (await requestStatus(a.txId)) === 1) && (await tokenBalance(recipient)) === before.to);
const ok = await settleRequest(a.txId, "approve");
console.log(`approve ${etherscanTx(ok.hash)}`);
check("the signed approval executes the transfer", await until(async () => (await requestStatus(a.txId)) === 5 && (await tokenBalance(recipient)) === before.to + u(5n)));

const b = await requestTransfer(recipient, u(7n));
console.log(`request #${b.txId} ${etherscanTx(b.hash)}`);
const no = await settleRequest(b.txId, "cancel");
console.log(`cancel ${etherscanTx(no.hash)}`);
check("the signed cancellation ends it and nothing moved", await until(async () => (await requestStatus(b.txId)) === 4) && (await tokenBalance(recipient)) === before.to + u(5n));
check("the account paid out exactly 5", await until(async () => (await tokenBalance(account)) === before.acct - u(5n)));
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
