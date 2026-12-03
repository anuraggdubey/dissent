import { parseAbi } from "viem";

export const ENS_KEYS = { verifiedAgents: "dissent.verified-agents" } as const;
export const resolverAbiFor = parseAbi(["function setText(bytes name, string key, string value)"]);
