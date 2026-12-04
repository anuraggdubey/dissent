import "./env";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { decodeFunctionResult, encodeFunctionData, namehash, parseAbi, toHex, type Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { packetToBytes } from "viem/ens";
import { answerLookup } from "@dissent/shared/chain";
import { jurorRecord } from "@dissent/shared/benchmark";
import { JUROR_ROLES } from "@dissent/shared/constants";
import { requireEnv } from "./env";
import { publicClient, registryAbi } from "./lib/ens";

// Steps 119, 120 and 132: a juror's record resolves through the CCIP-Read gateway, the contract
// accepts only the gateway's signature, and benchmark and live counts are served separately.
// Needs the web app on :3000 (the gateway route).
const here = path.dirname(fileURLToPath(import.meta.url));
const { abi } = JSON.parse(readFileSync(path.resolve(here, "../contracts/artifacts/src/RecordGateway.sol/RecordGateway.json"), "utf8")) as { abi: never };
const resolver = requireEnv("ENS_GATEWAY_RESOLVER") as Hex;
const parent = requireEnv("ENS_PARENT_NAME");
const textAbi = parseAbi(["function text(bytes32 node, string key) view returns (string)"]);
const resolveAbi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes)"]);

const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

// What the ENS universal resolver does: call resolve() on the name's resolver. The RPC client follows the CCIP-Read redirect.
async function lookup(name: string, key: string) {
  const data = encodeFunctionData({ abi: textAbi, functionName: "text", args: [namehash(name), key] });
  const raw = await publicClient.readContract({ address: resolver, abi: resolveAbi, functionName: "resolve", args: [toHex(packetToBytes(name)), data] });
  return decodeFunctionResult({ abi: textAbi, functionName: "text", data: raw });
}

const set = await publicClient.readContract({ address: process.env.ENS_PARENT_REGISTRY as Hex, abi: registryAbi, functionName: "getResolver", args: ["record"] });
check(`record.${parent} points at the gateway contract`, set.toLowerCase() === resolver.toLowerCase());

for (const role of JUROR_ROLES) {
  const name = `${role}.record.${parent}`;
  const db = await jurorRecord(role);
  const bench = JSON.parse(await lookup(name, "dissent.record.benchmark"));
  const live = JSON.parse(await lookup(name, "dissent.record.live"));
  const both = JSON.parse(await lookup(name, "dissent.record"));
  check(`${name}: benchmark counts match the database`, JSON.stringify(bench) === JSON.stringify(db.benchmark) && bench.votes > 0);
  check(`${name}: live counts are served separately and match`, JSON.stringify(live) === JSON.stringify(db.live));
  check(`${name}: the combined record carries both`, JSON.stringify(both.benchmark) === JSON.stringify(db.benchmark) && JSON.stringify(both.live) === JSON.stringify(db.live));
}
check("an unknown juror resolves to nothing", (await lookup(`nobody.record.${parent}`, "dissent.record")) === "");

// Trust: the contract must reject an answer signed by anyone but the gateway key, and an expired one.
const name = `chain.record.${parent}`;
const callData = encodeFunctionData({ abi: resolveAbi, functionName: "resolve", args: [toHex(packetToBytes(name)), encodeFunctionData({ abi: textAbi, functionName: "text", args: [namehash(name), "dissent.record"] })] });
const callback = async (response: Hex) => publicClient.readContract({ address: resolver, abi, functionName: "resolveCallback", args: [response, callData] } as never).then(() => "accepted", (e) => String(e));
const forged = await answerLookup(callData, resolver, jurorRecord, generatePrivateKey());
check("an answer signed by a stranger is rejected", /BadSignature/.test(await callback(forged.data)));
const stale = await answerLookup(callData, resolver, jurorRecord, requireEnv("ENS_GATEWAY_SIGNER_KEY").replace(/^(?!0x)/, "0x") as Hex, -60);
check("an expired answer is rejected", /Expired/.test(await callback(stale.data)));
const good = await answerLookup(callData, resolver, jurorRecord, requireEnv("ENS_GATEWAY_SIGNER_KEY").replace(/^(?!0x)/, "0x") as Hex);
check("the gateway's own answer is accepted", (await callback(good.data)) === "accepted");

console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
