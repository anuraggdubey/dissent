import "./env";
import { Client, AccountId, PrivateKey } from "@hashgraph/sdk";
import { uaidFor } from "./lib/uaid";
import { parseAbi, parseEventLogs, toHex, type Hex } from "viem";
import { packetToBytes } from "viem/ens";
import { readText } from "@dissent/shared/chain";
import { postMessage } from "@dissent/shared/chain";
import { getDb, jurors } from "@dissent/shared/db";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";
import { account, publicClient, resolverAbi, send } from "./lib/ens";
import { eq } from "drizzle-orm";

// Steps 13, 14, 45, 46 and 107: every agent gets two identities.
//  - HCS-14: a Universal Agent ID (UAID, AID method): the SDK canonicalises the agent's data, we hash it with SHA-384 and
//    base58-encode it, and attach routing parameters. It is NOT registered in the Hashgraph Online registry (see TAKEOVER.md).
//  - ERC-8004: an NFT in the Identity Registry on Sepolia, whose registration file names the ENS name, the
//    Hedera account and the UAID. The ENS name then claims it back with an ENSIP-25 `agent-registration` record.
// Both ends are written to ENS, and all UAIDs are sealed in one `header` message on the vault topic.
const REGISTRY = "0x8004A818BFB912233c491871b3d84c89A494BD9e" as Hex; // ERC-8004 Identity Registry, Ethereum Sepolia
const CHAIN_ID = 11155111;
const registryAbi = parseAbi(["function register(string agentURI) returns (uint256 agentId)", "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)", "function ownerOf(uint256 tokenId) view returns (address)"]);

/** ERC-7930 interoperable address of the registry, as ENSIP-25 keys it: version, chain type, chain ref, address. */
const interop = (chainId: number, address: Hex) => {
  const ref = chainId.toString(16).padStart(Math.ceil(chainId.toString(16).length / 2) * 2, "0");
  return `0x0001${"0000"}${(ref.length / 2).toString(16).padStart(2, "0")}${ref}14${address.slice(2).toLowerCase()}`;
};

const parent = requireEnv("ENS_PARENT_NAME");
const resolver = requireEnv("ENS_RESOLVER") as Hex;
const agents = [
  { id: "TRADER", name: `trader.vault.${parent}`, accountId: requireEnv("AGENT_ACCOUNT_ID"), key: requireEnv("AGENT_KEY"), role: null },
  ...(["chain", "source", "skeptic"] as const).map((r) => ({ id: r.toUpperCase(), name: `${r}.jury.${parent}`, accountId: requireEnv(`JUROR_${r.toUpperCase()}_ACCOUNT_ID`), key: requireEnv(`JUROR_${r.toUpperCase()}_KEY`), role: r })),
];
const setText = (name: string, key: string, value: string) => send({ address: resolver, abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), key, value] });

async function main() {
  const uaids: Record<string, string> = {};
  for (const a of agents) {
    // --- HCS-14 ---
    const uaid = uaidFor(a.name, a.accountId);
    uaids[a.name] = uaid;
    console.log(`${a.name}: UAID ${uaid}`);

    // --- ERC-8004 ---
    let agentId = process.env[`ERC8004_${a.id}`];
    if (!agentId) {
      const file = {
        type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
        name: a.name,
        description: (await readText(a.name, "agent-context").catch(() => "")) || `Dissent agent ${a.name}`,
        services: [
          { name: "ENS", endpoint: a.name, version: "v1" },
          { name: "Hedera", endpoint: `hedera:testnet:${a.accountId}` },
          { name: "HCS-14", endpoint: uaid },
        ],
        x402Support: false,
        active: true,
        supportedTrust: ["reputation"],
      };
      const agentURI = `data:application/json;base64,${Buffer.from(JSON.stringify(file)).toString("base64")}`;
      const hash = await send({ address: REGISTRY, abi: registryAbi, functionName: "register", args: [agentURI] });
      const receipt = await publicClient.getTransactionReceipt({ hash });
      const [ev] = parseEventLogs({ abi: registryAbi, eventName: "Registered", logs: receipt.logs });
      agentId = ev!.args.agentId.toString();
      saveEnv(`ERC8004_${a.id}`, agentId);
    }
    console.log(`${a.name}: ERC-8004 agent #${agentId}`);

    // --- ENS records: the name claims the ERC-8004 identity (ENSIP-25) and carries the UAID ---
    const claimKey = `agent-registration[${interop(CHAIN_ID, REGISTRY)}][${agentId}]`;
    if ((await readText(a.name, claimKey).catch(() => "")) !== "1") await setText(a.name, claimKey, "1");
    if ((await readText(a.name, "dissent.uaid").catch(() => "")) !== uaid) await setText(a.name, "dissent.uaid", uaid);
    const ref = `eip155:${CHAIN_ID}:${REGISTRY}/${agentId}`;
    if ((await readText(a.name, "dissent.erc8004").catch(() => "")) !== ref) await setText(a.name, "dissent.erc8004", ref);

    // --- database: jurors carry their UAID ---
    if (a.role) {
      const db = getDb();
      const [row] = await db.select().from(jurors).where(eq(jurors.ensName, a.name));
      if (row) await db.update(jurors).set({ uaid }).where(eq(jurors.ensName, a.name));
      else await db.insert(jurors).values({ ensName: a.name, role: a.role, uaid });
    }
  }

  // --- HCS: one header message that seals every UAID on the topic ---
  if (!process.env.HCS_HEADER_SEQ) {
    const client = Client.forName(process.env.HEDERA_NETWORK ?? "testnet");
    client.setOperator(AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID")), PrivateKey.fromStringECDSA(requireEnv("HEDERA_OPERATOR_KEY")));
    const posted = await postMessage(client, requireEnv("HCS_TOPIC_ID"), { type: "header", proposalId: "header", uaids });
    client.close();
    saveEnv("HCS_HEADER_SEQ", String(posted.seq));
    console.log(`header with all UAIDs sealed on the topic at sequence ${posted.seq}`);
  }
  void account;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
