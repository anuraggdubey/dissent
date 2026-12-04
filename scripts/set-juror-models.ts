import "./env";
import { toHex, type Hex } from "viem";
import { packetToBytes } from "viem/ens";
import { readText } from "@dissent/shared/chain";
import { JUROR_ROLES } from "@dissent/shared/constants";
import { requireEnv } from "./env";
import { resolverAbi, send } from "./lib/ens";

// The juror ENS names advertise the model each juror really runs, read from the same env the juror reads.
const resolver = requireEnv("ENS_RESOLVER") as Hex;
for (const role of JUROR_ROLES) {
  const name = `${role}.jury.${requireEnv("ENS_PARENT_NAME")}`;
  const model = requireEnv(`JUROR_${role.toUpperCase()}_MODEL`);
  if ((await readText(name, "dissent.model")) === model) {
    console.log(`${name}: already ${model}`);
    continue;
  }
  await send({ address: resolver, abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), "dissent.model", model] });
  console.log(`${name}: dissent.model = ${model}`);
}
