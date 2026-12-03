import "./env";
import {
  AccountId,
  Hbar,
  PrivateKey,
  ScheduleCreateTransaction,
  ScheduleId,
  ScheduleSignTransaction,
  TransferTransaction,
} from "@hashgraph/sdk";
import { ecdsaKey, operatorClient } from "./lib/hedera";
import { requireEnv } from "./env";

const client = operatorClient();
const vault = AccountId.fromString(requireEnv("VAULT_ACCOUNT_ID"));
const operator = AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID"));
const mirror = "https://testnet.mirrornode.hedera.com/api/v1";

async function schedule(memo: string): Promise<ScheduleId> {
  const inner = new TransferTransaction().addHbarTransfer(vault, new Hbar(-1)).addHbarTransfer(operator, new Hbar(1));
  const tx = await new ScheduleCreateTransaction().setScheduledTransaction(inner).setScheduleMemo(memo).execute(client);
  const id = (await tx.getReceipt(client)).scheduleId;
  if (!id) throw new Error("no schedule id");
  return id;
}

async function sign(id: ScheduleId, key: PrivateKey) {
  const frozen = await new ScheduleSignTransaction().setScheduleId(id).freezeWith(client).sign(key);
  await (await frozen.execute(client)).getReceipt(client);
}

async function executed(id: ScheduleId): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 6000)); // let the mirror node catch up
  const res = await fetch(`${mirror}/schedules/${id}`);
  const body = (await res.json()) as { executed_timestamp: string | null };
  return body.executed_timestamp !== null;
}

let failed = false;
function check(name: string, got: boolean, want: boolean) {
  const ok = got === want;
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} (executed=${got})`);
}

async function main() {
  const [j1, j2] = [ecdsaKey("JUROR_CHAIN_KEY"), ecdsaKey("JUROR_SOURCE_KEY")];

  const a = await schedule("test: operator only");
  check("operator alone does nothing", await executed(a), false);

  const b = await schedule("test: one juror");
  await sign(b, j1);
  check("one juror signature does not execute", await executed(b), false);
  await sign(b, j2);
  check("two juror signatures execute", await executed(b), true);

  const c = await schedule("test: owner");
  await sign(c, ecdsaKey("OWNER_DEMO_KEY"));
  check("owner alone executes", await executed(c), true);
}

main()
  .catch((e) => {
    console.error(e);
    failed = true;
  })
  .finally(() => {
    client.close();
    process.exitCode = failed ? 1 : 0;
  });
