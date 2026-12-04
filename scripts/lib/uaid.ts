import { createHash } from "node:crypto";
import { HCS14Client } from "@hashgraphonline/standards-sdk";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const base58 = (b: Buffer) => {
  let n = BigInt("0x" + b.toString("hex"));
  let out = "";
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const byte of b) {
    if (byte !== 0) break;
    out = "1" + out;
  }
  return out;
};
const hcs14 = new HCS14Client();
export const uaidFor = (name: string, accountId: string) => {
  const { canonicalJson } = hcs14.canonicalizeAgentData({ registry: "dissent", name, version: "1.0.0", protocol: "mcp", nativeId: accountId, skills: [] });
  return `uaid:aid:${base58(createHash("sha384").update(canonicalJson).digest())};uid=${accountId};registry=dissent;proto=mcp;nativeId=${name}`;
};
