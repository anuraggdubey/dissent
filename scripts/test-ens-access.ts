import "./env";
import { toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { packetToBytes } from "viem/ens";
import { publishStatus, readText } from "@dissent/shared/chain";
import { requireEnv } from "./env";
import { account, publicClient, resolverAbi } from "./lib/ens";

// Step 118 (Enhanced Access Control): the app's key can write the status record and nothing else; the
// owner's key still writes everything. Failed writes are simulated, so they cost no gas.
const name = `vault.${requireEnv("ENS_PARENT_NAME")}`;
const resolver = requireEnv("ENS_RESOLVER") as Hex;
const app = privateKeyToAccount(requireEnv("ENS_APP_KEY") as Hex);
const dns = toHex(packetToBytes(name));
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

const can = async (who: typeof app | typeof account, key: string) =>
  publicClient.simulateContract({ account: who, address: resolver, abi: resolverAbi, functionName: "setText", args: [dns, key, "x"] }).then(() => true, () => false);

check("the app key can set dissent.status", await can(app, "dissent.status"));
for (const key of ["dissent.limit", "dissent.threshold", "dissent.jurors", "dissent.pettyCap", "dissent.paused", "dissent.hedera-vault", "dissent.verified-agents", "description"])
  check(`the app key cannot set ${key}`, !(await can(app, key)));
check("the owner key can still set a rule record", await can(account, "dissent.limit"));
check("the owner key can still set dissent.status", await can(account, "dissent.status"));

const stamp = `access test ${new Date().toISOString()}`;
const tx = await publishStatus(name, stamp);
check("the app really writes the status record onchain", !!tx && (await readText(name, "dissent.status")) === stamp);
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
