import "./env";
import { toHex, type Hex } from "viem";
import { packetToBytes } from "viem/ens";
import { readText } from "@dissent/shared/chain";
import { JUROR_ROLES } from "@dissent/shared/constants";
import { requireEnv } from "./env";
import { resolverAbi, send } from "./lib/ens";

// ENSIP-26: each juror name publishes its public MCP endpoint, so an agent can find the juror from the name alone.
// Usage: pnpm --filter @dissent/scripts set:endpoints   (uses the deployed project aliases)
const resolver = requireEnv("ENS_RESOLVER") as Hex;
for (const role of JUROR_ROLES) {
  const name = `${role}.jury.${requireEnv("ENS_PARENT_NAME")}`;
  const url = `https://dissent-juror-${role}.vercel.app/api/mcp`;
  if ((await readText(name, "agent-endpoint[mcp]").catch(() => "")) === url) {
    console.log(`${name}: already ${url}`);
    continue;
  }
  await send({ address: resolver, abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), "agent-endpoint[mcp]", url] });
  console.log(`${name}: agent-endpoint[mcp] = ${url}`);
}
process.exit(0);
