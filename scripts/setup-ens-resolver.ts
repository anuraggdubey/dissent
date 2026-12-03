import "./env";
import { encodeFunctionData, keccak256, toBytes, type Hex } from "viem";
import { randomBytes } from "node:crypto";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";
import { ENS, RESOLVER_OWNER_ROLES, account, factoryAbi, publicClient, registryAbi, resolverAbi, send } from "./lib/ens";

// Deploys one PermissionedResolver (owner holds the text/address roles) and points every name at it.
async function main() {
  const salt = BigInt(`0x${randomBytes(16).toString("hex")}`);
  const data = encodeFunctionData({
    abi: resolverAbi, functionName: "initialize",
    args: [[{ account: account.address, roleBitmap: RESOLVER_OWNER_ROLES }], []],
  });
  const resolver = await publicClient.readContract({
    address: ENS.verifiableFactory, abi: factoryAbi, functionName: "predictProxyAddress", args: [account.address, salt],
  });
  await send({ address: ENS.verifiableFactory, abi: factoryAbi, functionName: "deployProxy", args: [ENS.permissionedResolverImpl, salt, data] });
  saveEnv("ENS_RESOLVER", resolver);
  console.log(`resolver deployed: ${resolver}`);

  const targets: [Hex, string][] = [
    [requireEnv("ENS_PARENT_REGISTRY") as Hex, "vault"],
    [requireEnv("ENS_PARENT_REGISTRY") as Hex, "jury"],
    [requireEnv("ENS_VAULT_REGISTRY") as Hex, "trader"],
    [requireEnv("ENS_JURY_REGISTRY") as Hex, "chain"],
    [requireEnv("ENS_JURY_REGISTRY") as Hex, "source"],
    [requireEnv("ENS_JURY_REGISTRY") as Hex, "skeptic"],
  ];
  for (const [registry, label] of targets) {
    await send({
      address: registry, abi: registryAbi, functionName: "setResolver",
      args: [BigInt(keccak256(toBytes(label))), resolver],
    });
    console.log(`${label}: resolver set`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
