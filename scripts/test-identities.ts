import "./env";
import { parseAbi, type Hex } from "viem";
import { forProposal, readText, readTopic } from "@dissent/shared/chain";
import { getDb, jurors } from "@dissent/shared/db";
import { requireEnv } from "./env";
import { account, publicClient } from "./lib/ens";
import { uaidFor } from "./lib/uaid";

// Steps 13, 14, 45, 46 and 107: every agent's two identities exist and agree with each other.
const REGISTRY = "0x8004A818BFB912233c491871b3d84c89A494BD9e" as Hex;
const abi = parseAbi(["function ownerOf(uint256) view returns (address)", "function tokenURI(uint256) view returns (string)"]);
const parent = requireEnv("ENS_PARENT_NAME");
const ids = [["TRADER", `trader.vault.${parent}`, "AGENT_ACCOUNT_ID"], ["CHAIN", `chain.jury.${parent}`, "JUROR_CHAIN_ACCOUNT_ID"], ["SOURCE", `source.jury.${parent}`, "JUROR_SOURCE_ACCOUNT_ID"], ["SKEPTIC", `skeptic.jury.${parent}`, "JUROR_SKEPTIC_ACCOUNT_ID"]] as const;
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

const header = forProposal(await readTopic(requireEnv("HCS_TOPIC_ID"), 1), "header").find((m) => m.msg.type === "header");
const dbJurors = await getDb().select().from(jurors);
for (const [id, name, acctVar] of ids) {
  const agentId = BigInt(requireEnv(`ERC8004_${id}`));
  const uaid = uaidFor(name, requireEnv(acctVar));
  const owner = await publicClient.readContract({ address: REGISTRY, abi, functionName: "ownerOf", args: [agentId] });
  const uri = await publicClient.readContract({ address: REGISTRY, abi, functionName: "tokenURI", args: [agentId] });
  const file = JSON.parse(Buffer.from(uri.split(",")[1]!, "base64").toString());
  check(`${name}: ERC-8004 agent #${agentId} is owned by the deployer`, owner.toLowerCase() === account.address.toLowerCase());
  check(`${name}: its registration file names the ENS name, the Hedera account and the UAID`, file.name === name && file.services.some((s: { name: string; endpoint: string }) => s.name === "HCS-14" && s.endpoint === uaid));
  check(`${name}: ENS carries the same UAID`, (await readText(name, "dissent.uaid")) === uaid);
  check(`${name}: ENS claims the ERC-8004 identity (ENSIP-25 agent-registration record)`, (await readText(name, "dissent.erc8004")).endsWith(`/${agentId}`) && uaid.startsWith("uaid:aid:"));
  check(`${name}: its UAID is sealed in the HCS header`, header?.msg.type === "header" && header.msg.uaids[name] === uaid);
}
for (const role of ["chain", "source", "skeptic"]) check(`${role} juror row in the database holds its UAID`, dbJurors.some((j) => j.role === role && j.uaid === uaidFor(`${role}.jury.${parent}`, requireEnv(`JUROR_${role.toUpperCase()}_ACCOUNT_ID`))));
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
