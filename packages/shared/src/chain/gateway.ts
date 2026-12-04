import { decodeFunctionData, encodeAbiParameters, encodePacked, keccak256, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { JUROR_ROLES, type JurorRole } from "../constants";

// CCIP-Read (EIP-3668) gateway logic for the record resolver. A juror's name resolves through the
// RecordGateway contract, which sends the lookup here; this signs an answer built from the database.

const abi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes)", "function text(bytes32 node, string key) view returns (string)"]);

/** Reads a DNS-encoded name (length-prefixed labels) back into labels. */
export function decodeDnsName(bytes: Hex): string[] {
  const b = Buffer.from(bytes.slice(2), "hex");
  const labels: string[] = [];
  for (let i = 0; i < b.length && b[i] !== 0; ) {
    const len = b[i]!;
    labels.push(b.subarray(i + 1, i + 1 + len).toString("utf8"));
    i += 1 + len;
  }
  return labels;
}

export interface RecordSource {
  (role: JurorRole): Promise<{ juror: string; benchmark: Counts; live: Counts }>;
}
interface Counts {
  votes: number;
  dissents: number;
  dissentsRight: number;
}

/** The text records served per juror. Benchmark and live counts are kept apart, and also served together. */
export const GATEWAY_KEYS = ["dissent.record", "dissent.record.benchmark", "dissent.record.live"] as const;

export async function textFor(labels: string[], key: string, source: RecordSource): Promise<string> {
  const role = labels[0] as JurorRole | undefined;
  if (!role || !(JUROR_ROLES as readonly string[]).includes(role)) return "";
  const rec = await source(role);
  if (key === "dissent.record") return JSON.stringify({ juror: rec.juror, benchmark: rec.benchmark, live: rec.live, note: "benchmark counts come from our own synthetic scenarios; live counts from scored decisions" });
  if (key === "dissent.record.benchmark") return JSON.stringify(rec.benchmark);
  if (key === "dissent.record.live") return JSON.stringify(rec.live);
  return "";
}

export interface SignedAnswer {
  data: Hex;
  /** What the lookup asked and answered, for logs and tests. */
  question: { labels: string[]; key: string };
  answer: string;
}

/**
 * Answers one CCIP-Read request. `callData` is the encoded resolve(name, data) call the contract
 * sent; `sender` is the resolver contract. The reply is abi.encode(result, expires, signature) with
 * the signature over (contract, expiry, request, result), exactly what RecordGateway checks.
 */
export async function answerLookup(callData: Hex, sender: Hex, source: RecordSource, signerKey: Hex, ttlSec = 300): Promise<SignedAnswer> {
  const { args } = decodeFunctionData({ abi, data: callData });
  const [name, data] = args as [Hex, Hex];
  const inner = decodeFunctionData({ abi, data });
  if (inner.functionName !== "text") throw new Error(`only text records are served, not ${inner.functionName}`);
  const [, key] = inner.args as [Hex, string];
  const labels = decodeDnsName(name);
  const value = await textFor(labels, key, source);

  const result = encodeAbiParameters([{ type: "string" }], [value]);
  const expires = BigInt(Math.floor(Date.now() / 1000) + ttlSec);
  const digest = keccak256(encodePacked(["bytes", "address", "uint64", "bytes32", "bytes32"], ["0x1900", sender, expires, keccak256(callData), keccak256(result)]));
  const sig = await privateKeyToAccount(signerKey).sign({ hash: digest });
  return { data: encodeAbiParameters([{ type: "bytes" }, { type: "uint64" }, { type: "bytes" }], [result, expires, sig]), question: { labels, key }, answer: value };
}
