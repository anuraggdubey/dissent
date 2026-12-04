import "./env";
import { AccountUpdateTransaction, AccountId, PublicKey } from "@hashgraph/sdk";
import { toHex, type Hex } from "viem";
import { packetToBytes } from "viem/ens";
import { checkDrift, desiredKey, getAccount, parseMirrorKey, readJuror, readText, readVaultRules } from "@dissent/shared/chain";
import { requireEnv } from "./env";
import { resolverAbi, send } from "./lib/ens";
import { ecdsaKey, operatorClient } from "./lib/hedera";
import { gatherConsent, syncVaultKey } from "./lib/keysync";

// Step 117, live: ENS and the vault key disagree, the owner syncs the key, each juror signs only because
// ENS agrees. A rotation ENS does not describe is refused by all three. Everything is restored at the end.
// Needs the three jurors on :3001 to :3003.
const name = `vault.${requireEnv("ENS_PARENT_NAME")}`;
const resolver = requireEnv("ENS_RESOLVER") as Hex;
const setThreshold = (v: string) => send({ address: resolver, abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), "dissent.threshold", v] });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

async function waitFor(fn: () => Promise<boolean>, ms = 90_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await sleep(4000);
  }
  return false;
}
const drift = async () => {
  const rules = await readVaultRules(name);
  return checkDrift(rules, await Promise.all(rules.jurors.map(readJuror)));
};
const keyThreshold = async () => parseMirrorKey((await getAccount((await readVaultRules(name)).hederaVault)).key)?.keys?.find((k) => k.threshold !== undefined && (k.keys?.length ?? 0) > 1)?.threshold;

const original = await readText(name, "dissent.threshold");
try {
  check("starts in sync: the key already matches ENS", (await syncVaultKey()).changed === false && (await drift()).ok);

  // A rotation ENS does not describe must be refused by every juror.
  const client = operatorClient();
  const rules = await readVaultRules(name);
  const jurors = await Promise.all(rules.jurors.map(readJuror));
  const rogue = desiredKey(ecdsaKey("OWNER_DEMO_KEY").publicKey, jurors.map((j) => PublicKey.fromStringECDSA(j.pubkey.replace(/^0x/, ""))), 3);
  const tx = await new AccountUpdateTransaction().setAccountId(AccountId.fromString(rules.hederaVault)).setKey(rogue).freezeWith(client).sign(ecdsaKey("OWNER_DEMO_KEY"));
  const refused = await gatherConsent(Buffer.from(tx.toBytes()).toString("base64"));
  client.close();
  check("a key rotation that ENS does not describe is refused by the first juror", !refused.ok && refused.answers[0]?.consent === false && /ENS describes/.test(refused.answers[0]?.reasons.join(" ") ?? ""));

  // Make ENS say 3 of 3, then sync.
  await setThreshold("3");
  check("ENS now says 3, so the app sees drift", await waitFor(async () => !(await drift()).ok));
  const synced = await syncVaultKey({ retries: 8 });
  check("the owner syncs the key and all three jurors consent", synced.changed === true && synced.answers?.length === 3 && synced.answers.every((a) => a.consent));
  check("the vault key is now 3 of 3 and drift is gone", (await waitFor(async () => (await keyThreshold()) === 3)) && (await waitFor(async () => (await drift()).ok)));

  // And back.
  await setThreshold(original);
  check("ENS back to 2 shows drift again", await waitFor(async () => !(await drift()).ok));
  const back = await syncVaultKey({ retries: 8 });
  check("syncing again returns the key to 2 of 3", back.changed === true && (await waitFor(async () => (await keyThreshold()) === Number(original))) && (await waitFor(async () => (await drift()).ok)));
} finally {
  if ((await readText(name, "dissent.threshold")) !== original) await setThreshold(original);
  const fix = await syncVaultKey({ retries: 8 }).catch((e) => ({ changed: false, error: String(e) }));
  console.log("cleanup sync:", JSON.stringify(fix));
}
check("restored: ENS threshold and vault key agree again", (await readText(name, "dissent.threshold")) === original && (await waitFor(async () => (await drift()).ok)));
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
