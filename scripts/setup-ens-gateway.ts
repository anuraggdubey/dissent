import "./env";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { keccak256, toBytes, zeroAddress, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";
import { NAME_TOKEN_ROLES, account, publicClient, registryAbi, send, walletClient } from "./lib/ens";

// Steps 119 and 120: deploy the CCIP-Read record resolver and point `record.<parent>` at it, so
// `<role>.record.<parent>` resolves a juror's live track record through /api/ens/gateway.
// Build the contract first: pnpm --filter @dissent/contracts build
// Usage: pnpm --filter @dissent/scripts setup:gateway [gateway-url-template]
const here = path.dirname(fileURLToPath(import.meta.url));
const artifact = JSON.parse(readFileSync(path.resolve(here, "../contracts/artifacts/src/RecordGateway.sol/RecordGateway.json"), "utf8")) as { abi: never; bytecode: Hex };
const url = process.argv[2] ?? process.env.ENS_GATEWAY_URL ?? "http://localhost:3000/api/ens/gateway?sender={sender}&data={data}";
const signerKey = requireEnv("ENS_GATEWAY_SIGNER_KEY");
const signer = privateKeyToAccount((signerKey.startsWith("0x") ? signerKey : `0x${signerKey}`) as Hex).address;
const parentRegistry = requireEnv("ENS_PARENT_REGISTRY") as Hex;

async function main() {
  const existing = process.env.ENS_GATEWAY_RESOLVER as Hex | undefined;
  let resolver = existing;
  if (resolver) {
    // Already deployed: only point it at the new URL.
    await send({ address: resolver, abi: [{ type: "function", name: "setUrl", stateMutability: "nonpayable", inputs: [{ name: "_url", type: "string" }], outputs: [] }] as const, functionName: "setUrl", args: [url] });
    console.log(`gateway ${resolver} now points at ${url}`);
  } else {
    const hash = await walletClient.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [url, signer], account });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    resolver = receipt.contractAddress!;
    saveEnv("ENS_GATEWAY_RESOLVER", resolver);
    console.log(`gateway deployed at ${resolver} (signer ${signer})`);
  }
  saveEnv("ENS_GATEWAY_URL", url);

  // Register `record` under the parent name with the gateway as its resolver, or re-point an existing one.
  const owner = await publicClient.readContract({ address: parentRegistry, abi: registryAbi, functionName: "findOwner", args: ["record"] }).catch(() => zeroAddress);
  if (owner === zeroAddress || owner === undefined) {
    const expiry = BigInt(Math.floor(Date.now() / 1000)) + 31_536_000n - 86_400n;
    await send({ address: parentRegistry, abi: registryAbi, functionName: "register", args: ["record", account.address, zeroAddress, resolver, NAME_TOKEN_ROLES, expiry] });
    console.log(`registered record.${requireEnv("ENS_PARENT_NAME")}`);
  } else {
    await send({ address: parentRegistry, abi: registryAbi, functionName: "setResolver", args: [BigInt(keccak256(toBytes("record"))), resolver] });
    console.log("record name re-pointed at the gateway");
  }
  const set = await publicClient.readContract({ address: parentRegistry, abi: registryAbi, functionName: "getResolver", args: ["record"] });
  console.log(`registry resolver for record.${requireEnv("ENS_PARENT_NAME")}: ${set}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
