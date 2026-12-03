import { createPublicClient, decodeFunctionResult, encodeFunctionData, http, namehash, parseAbi, toHex, type Hex } from "viem";
import { sepolia } from "viem/chains";
import { packetToBytes } from "viem/ens";
import { ENS_KEYS } from "../constants";

const resolverAbi = parseAbi([
  "function resolve(bytes name, bytes data) view returns (bytes)",
  "function text(bytes32 node, string key) view returns (string)",
]);

export interface VaultRules {
  limit: number;
  threshold: number;
  jurors: string[];
  pettyCap: number;
  paused: boolean;
  hederaVault: string;
  hcsTopic: string;
}

export interface JurorRecord {
  name: string;
  pubkey: string;
  model: string;
  hederaAccount: string;
  endpoint: string | null;
}

function client() {
  const url = process.env.SEPOLIA_RPC_URL;
  if (!url) throw new Error("SEPOLIA_RPC_URL is not set");
  return createPublicClient({ chain: sepolia, transport: http(url) });
}

/** Reads one text record. Resolver is configurable so a gateway or new resolver can replace it. */
export async function readText(name: string, key: string, resolver = process.env.ENS_RESOLVER as Hex | undefined): Promise<string> {
  if (!resolver) throw new Error("ENS_RESOLVER is not set");
  const data = encodeFunctionData({ abi: resolverAbi, functionName: "text", args: [namehash(name), key] });
  const raw = await client().readContract({
    address: resolver,
    abi: resolverAbi,
    functionName: "resolve",
    args: [toHex(packetToBytes(name)), data],
  });
  return decodeFunctionResult({ abi: resolverAbi, functionName: "text", data: raw });
}

export async function readTexts(name: string, keys: string[]): Promise<Record<string, string>> {
  const vals = await Promise.all(keys.map((k) => readText(name, k)));
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]!]));
}

const num = (s: string, what: string) => {
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`ENS record ${what} is not a number: "${s}"`);
  return n;
};

/** The vault's rules, read live on every decision. Nothing here is cached or hard-coded. */
export async function readVaultRules(vaultName: string): Promise<VaultRules> {
  const r = await readTexts(vaultName, [
    ENS_KEYS.limit,
    ENS_KEYS.threshold,
    ENS_KEYS.jurors,
    ENS_KEYS.pettyCap,
    ENS_KEYS.paused,
    ENS_KEYS.hederaVault,
    ENS_KEYS.hcsTopic,
  ]);
  return {
    limit: num(r[ENS_KEYS.limit]!, "limit"),
    threshold: num(r[ENS_KEYS.threshold]!, "threshold"),
    jurors: r[ENS_KEYS.jurors]!.split(",").map((s) => s.trim()).filter(Boolean),
    pettyCap: num(r[ENS_KEYS.pettyCap]!, "pettyCap"),
    paused: r[ENS_KEYS.paused] === "true",
    hederaVault: r[ENS_KEYS.hederaVault]!,
    hcsTopic: r[ENS_KEYS.hcsTopic]!,
  };
}

export async function readJuror(name: string): Promise<JurorRecord> {
  const r = await readTexts(name, [ENS_KEYS.pubkey, ENS_KEYS.model, "dissent.hedera-account", "agent-endpoint[mcp]"]);
  return {
    name,
    pubkey: r[ENS_KEYS.pubkey]!,
    model: r[ENS_KEYS.model]!,
    hederaAccount: r["dissent.hedera-account"]!,
    endpoint: r["agent-endpoint[mcp]"] || null,
  };
}
