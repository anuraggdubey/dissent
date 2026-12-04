import official from "@bloxchain/contracts/official-deployed-addresses.json" with { type: "json" };
import { GuardController, RuntimeRBAC, getOfficialBasicMint, resolveOfficialNetwork, basicFactorySendGasLimit, BasicFactory } from "@bloxchain/sdk";
import { createPublicClient, createWalletClient, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { requireEnv } from "../env";

// Shared plumbing for the Bloxchain scripts: clients for each of the five keys, and the official catalog.
export const net = resolveOfficialNetwork(official as never, sepolia.id);
export const mint = getOfficialBasicMint(net);
export const catalog = (official as unknown as { catalog: { contracts: Record<string, { address: Address }> } }).catalog.contracts;
export const rbacDefinitions = catalog.RuntimeRBACDefinitions!.address;
export const guardDefinitions = catalog.GuardControllerDefinitions!.address;

const rpc = requireEnv("SEPOLIA_RPC_URL");
export const publicClient = createPublicClient({ chain: sepolia, transport: http(rpc) });

const hex = (k: string) => (k.startsWith("0x") ? k : `0x${k}`) as Hex;
export const keyOf = (env: string) => hex(requireEnv(env));
export const who = (env: string) => privateKeyToAccount(keyOf(env));
export const walletFor = (env: string) => createWalletClient({ account: who(env), chain: sepolia, transport: http(rpc) });

/** The five roles: owner holds the setup and ownership, the agent only requests, the relay only signs approve or cancel, the broadcaster only submits. */
export const KEYS = { owner: "DEPLOYER_KEY", agent: "BLOXCHAIN_AGENT_KEY", relay: "BLOXCHAIN_APPROVER_KEY", broadcaster: "BLOXCHAIN_BROADCASTER_KEY", recovery: "BLOXCHAIN_RECOVERY_KEY" } as const;

export const factoryFor = (env: string) => new BasicFactory(publicClient, walletFor(env), mint.factory, sepolia, basicFactorySendGasLimit(net));
export const guardAs = (env: string, account: Address) => new GuardController(publicClient, walletFor(env), account, sepolia);
export const rbacAs = (env: string, account: Address) => new RuntimeRBAC(publicClient, walletFor(env), account, sepolia);
