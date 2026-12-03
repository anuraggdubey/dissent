import "./env";
import { decodeFunctionResult, encodeFunctionData, namehash, parseAbi, toHex } from "viem";
import { packetToBytes } from "viem/ens";
import { PrivateKey } from "@hashgraph/sdk";
import { ENS_KEYS } from "@dissent/shared";
import { requireEnv } from "./env";
import { publicClient, resolverAbi, send } from "./lib/ens";

const resolver = requireEnv("ENS_RESOLVER") as `0x${string}`;

const parent = requireEnv("ENS_PARENT_NAME");
const pub = (envName: string) => PrivateKey.fromStringECDSA(requireEnv(envName)).publicKey.toStringRaw();

async function setRecords(name: string, records: Record<string, string>) {
  const node = namehash(name);
  const calls = Object.entries(records).map(([k, v]) =>
    encodeFunctionData({ abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), k, v] }),
  );
  await send({ address: resolver, abi: resolverAbi, functionName: "multicall", args: [calls] });
  await new Promise((r) => setTimeout(r, 4000)); // public RPC nodes can lag a block
  for (const [k, v] of Object.entries(records)) {
    const raw = await publicClient.readContract({
      address: resolver,
      abi: parseAbi(["function resolve(bytes name, bytes data) view returns (bytes)"]),
      functionName: "resolve",
      args: [toHex(packetToBytes(name)), encodeFunctionData({ abi: resolverAbi, functionName: "text", args: [node, k] })],
    });
    const got = decodeFunctionResult({ abi: resolverAbi, functionName: "text", data: raw });
    if (got !== v) throw new Error(`${name} ${k} did not stick`);
  }
  console.log(`${name}: ${Object.keys(records).length} records set`);
}

async function main() {
  const jurors = [
    { role: "chain", key: "JUROR_CHAIN_KEY", acc: "JUROR_CHAIN_ACCOUNT_ID" },
    { role: "source", key: "JUROR_SOURCE_KEY", acc: "JUROR_SOURCE_ACCOUNT_ID" },
    { role: "skeptic", key: "JUROR_SKEPTIC_KEY", acc: "JUROR_SKEPTIC_ACCOUNT_ID" },
  ] as const;
  const jurorNames = jurors.map((j) => `${j.role}.jury.${parent}`);

  // Step 43: the vault's rules. Everything else reads these live.
  await setRecords(`vault.${parent}`, {
    [ENS_KEYS.limit]: "500",
    [ENS_KEYS.threshold]: "2",
    [ENS_KEYS.jurors]: jurorNames.join(","),
    [ENS_KEYS.pettyCap]: "25",
    [ENS_KEYS.paused]: "false",
    [ENS_KEYS.hederaVault]: requireEnv("VAULT_ACCOUNT_ID"),
    [ENS_KEYS.hcsTopic]: requireEnv("HCS_TOPIC_ID"),
    "dissent.token-usdc": requireEnv("TOKEN_USDC_ID"),
    description: "Dissent vault: no AI moves money alone. Two of three jurors must sign.",
  });

  // Step 44 and 47: the trader and each juror describe themselves.
  await setRecords(`trader.vault.${parent}`, {
    "dissent.hedera-account": requireEnv("PETTY_ACCOUNT_ID"),
    "agent-context": "Dissent trading agent. Proposes swaps for the vault. Cannot move vault funds without a jury.",
    description: "Dissent trading agent",
  });
  for (const j of jurors) {
    await setRecords(`${j.role}.jury.${parent}`, {
      [ENS_KEYS.pubkey]: pub(j.key),
      [ENS_KEYS.model]: process.env.JUROR_MODEL ?? "unset",
      "dissent.hedera-account": requireEnv(j.acc),
      "agent-context": `Dissent ${j.role} juror. Votes yes or no on vault moves with its own evidence and its own key.`,
      description: `Dissent ${j.role} juror`,
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
