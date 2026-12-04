import { decodeAbiParameters, encodeFunctionData, keccak256, namehash, parseAbi, recoverAddress, toHex, encodePacked, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { packetToBytes } from "viem/ens";
import { describe, expect, it } from "vitest";
import { answerLookup, decodeDnsName, textFor } from "./gateway";

const abi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes)", "function text(bytes32 node, string key) view returns (string)"]);
const source = async (role: string) => ({ juror: `${role}.jury.dissent.eth`, benchmark: { votes: 24, dissents: 3, dissentsRight: 2 }, live: { votes: 5, dissents: 1, dissentsRight: 0 } });
const request = (name: string, key: string) => encodeFunctionData({ abi, functionName: "resolve", args: [toHex(packetToBytes(name)), encodeFunctionData({ abi, functionName: "text", args: [namehash(name), key] })] });

describe("decodeDnsName", () => {
  it("reads labels back out of a DNS-encoded name", () => {
    expect(decodeDnsName(toHex(packetToBytes("chain.record.dissent.eth")))).toEqual(["chain", "record", "dissent", "eth"]);
  });
});

describe("textFor", () => {
  it("serves benchmark and live counts separately and together", async () => {
    expect(JSON.parse(await textFor(["chain", "record"], "dissent.record.benchmark", source))).toEqual({ votes: 24, dissents: 3, dissentsRight: 2 });
    expect(JSON.parse(await textFor(["chain", "record"], "dissent.record.live", source))).toEqual({ votes: 5, dissents: 1, dissentsRight: 0 });
    const both = JSON.parse(await textFor(["skeptic", "record"], "dissent.record", source));
    expect(both.benchmark.votes).toBe(24);
    expect(both.live.votes).toBe(5);
  });
  it("serves nothing for unknown jurors or keys", async () => {
    expect(await textFor(["nobody", "record"], "dissent.record", source)).toBe("");
    expect(await textFor(["chain", "record"], "avatar", source)).toBe("");
  });
});

describe("answerLookup", () => {
  const key = generatePrivateKey();
  const sender = "0x00000000000000000000000000000000000000aa" as Hex;

  it("signs an answer the contract can verify", async () => {
    const callData = request("chain.record.dissent.eth", "dissent.record.live");
    const out = await answerLookup(callData, sender, source, key);
    expect(out.question).toEqual({ labels: ["chain", "record", "dissent", "eth"], key: "dissent.record.live" });
    const [result, expires, sig] = decodeAbiParameters([{ type: "bytes" }, { type: "uint64" }, { type: "bytes" }], out.data);
    const digest = keccak256(encodePacked(["bytes", "address", "uint64", "bytes32", "bytes32"], ["0x1900", sender, expires, keccak256(callData), keccak256(result)]));
    expect(await recoverAddress({ hash: digest, signature: sig })).toBe(privateKeyToAccount(key).address);
    expect(decodeAbiParameters([{ type: "string" }], result)[0]).toBe(out.answer);
  });

  it("does not verify against a different request", async () => {
    const out = await answerLookup(request("chain.record.dissent.eth", "dissent.record"), sender, source, key);
    const [result, expires, sig] = decodeAbiParameters([{ type: "bytes" }, { type: "uint64" }, { type: "bytes" }], out.data);
    const other = request("source.record.dissent.eth", "dissent.record");
    const digest = keccak256(encodePacked(["bytes", "address", "uint64", "bytes32", "bytes32"], ["0x1900", sender, expires, keccak256(other), keccak256(result)]));
    expect(await recoverAddress({ hash: digest, signature: sig })).not.toBe(privateKeyToAccount(key).address);
  });

  it("refuses anything but text records", async () => {
    const addrCall = encodeFunctionData({ abi: parseAbi(["function resolve(bytes name, bytes data) view returns (bytes)"]), functionName: "resolve", args: [toHex(packetToBytes("a.eth")), "0x3b3b57de" + "00".repeat(32) as Hex] });
    await expect(answerLookup(addrCall, sender, source, key)).rejects.toThrow();
  });
});
