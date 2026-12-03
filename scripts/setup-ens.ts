import "./env";
import { encodeFunctionData, keccak256, zeroAddress, type Hex } from "viem";
import { randomBytes } from "node:crypto";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";
import {
  ENS, NAME_TOKEN_ROLES, OWNER_ROOT_ROLES, account, factoryAbi, mockUsdcAbi, publicClient,
  registrarAbi, registryAbi, send, userRegistryAbi,
} from "./lib/ens";

const parentName = requireEnv("ENS_PARENT_NAME"); // e.g. dissent.eth
const parentLabel = parentName.replace(/\.eth$/, "");
const DURATION = 31_536_000n; // one year

async function deployUserRegistry(): Promise<Hex> {
  const salt = BigInt(`0x${randomBytes(16).toString("hex")}`);
  const data = encodeFunctionData({
    abi: userRegistryAbi,
    functionName: "initialize",
    args: [[{ account: account.address, roleBitmap: OWNER_ROOT_ROLES }]],
  });
  const predicted = await publicClient.readContract({
    address: ENS.verifiableFactory, abi: factoryAbi, functionName: "predictProxyAddress", args: [account.address, salt],
  });
  await send({ address: ENS.verifiableFactory, abi: factoryAbi, functionName: "deployProxy", args: [ENS.userRegistryImpl, salt, data] });
  return predicted;
}

async function registerParent(): Promise<Hex> {
  const available = await publicClient.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "isAvailable", args: [parentLabel] });
  if (!available) throw new Error(`${parentName} is not available (or already registered). Run the subname step instead.`);

  const [price] = await publicClient.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "getRegisterPrice", args: [parentLabel, DURATION, ENS.mockUsdc] });
  console.log(`price: ${Number(price) / 1e6} mock USDC`);
  await send({ address: ENS.mockUsdc, abi: mockUsdcAbi, functionName: "mint", args: [account.address, price * 2n] });
  await send({ address: ENS.mockUsdc, abi: mockUsdcAbi, functionName: "approve", args: [ENS.ethRegistrar, price * 2n] });

  const parentRegistry = await deployUserRegistry();
  const secret = keccak256(randomBytes(32));
  const commitment = await publicClient.readContract({
    address: ENS.ethRegistrar, abi: registrarAbi, functionName: "makeCommitment",
    args: [parentLabel, account.address, secret, parentRegistry, ENS.publicResolver, DURATION, `0x${"00".repeat(32)}`],
  });
  await send({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "commit", args: [commitment] });
  const wait = Number(await publicClient.readContract({ address: ENS.ethRegistrar, abi: registrarAbi, functionName: "MIN_COMMITMENT_AGE" }));
  console.log(`commitment sent, waiting ${wait + 5}s`);
  await new Promise((r) => setTimeout(r, (wait + 5) * 1000));
  await send({
    address: ENS.ethRegistrar, abi: registrarAbi, functionName: "register",
    args: [parentLabel, account.address, secret, parentRegistry, ENS.publicResolver, DURATION, ENS.mockUsdc, `0x${"00".repeat(32)}`],
  });
  console.log(`registered ${parentName}`);
  saveEnv("ENS_PARENT_REGISTRY", parentRegistry);
  return parentRegistry;
}

// Registers `label` inside `registry`, optionally with its own child registry.
async function registerSub(registry: Hex, label: string, withChildren: boolean): Promise<Hex | typeof zeroAddress> {
  const child = withChildren ? await deployUserRegistry() : zeroAddress;
  const expiry = BigInt(Math.floor(Date.now() / 1000)) + DURATION - 86_400n;
  await send({
    address: registry, abi: registryAbi, functionName: "register",
    args: [label, account.address, child, ENS.publicResolver, NAME_TOKEN_ROLES, expiry],
  });
  console.log(`registered ${label}`);
  return child;
}

async function main() {
  const existing = process.env.ENS_PARENT_REGISTRY as Hex | undefined;
  const parentRegistry = existing ?? (await registerParent());

  const vaultRegistry = await registerSub(parentRegistry, "vault", true);
  const juryRegistry = await registerSub(parentRegistry, "jury", true);
  await registerSub(vaultRegistry as Hex, "trader", false);
  for (const j of ["chain", "source", "skeptic"]) await registerSub(juryRegistry as Hex, j, false);
  saveEnv("ENS_VAULT_REGISTRY", vaultRegistry);
  saveEnv("ENS_JURY_REGISTRY", juryRegistry);
  console.log(`names ready under ${parentName}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
