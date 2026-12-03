import { describe, expect, it } from "vitest";
import { compareDrift } from "./drift";
import { decodeKey, leafKeys, type KeyNode } from "./mirror";
import type { JurorRecord } from "./ens";

const PK = { a: "02" + "a".repeat(64), b: "03" + "b".repeat(64), c: "03" + "c".repeat(64), o: "02" + "0".repeat(64) };
const jurors = (keys: string[]): JurorRecord[] => keys.map((k, i) => ({ name: `j${i}.eth`, pubkey: k, model: "m", hederaAccount: "0.0.1", endpoint: null }));
const vaultKey = (t: number): KeyNode => ({
  threshold: 1,
  keys: [{ key: PK.o }, { threshold: t, keys: [{ key: PK.a }, { key: PK.b }, { key: PK.c }] }],
});
const rules = (t: number) => ({ threshold: t, jurors: ["j0.eth", "j1.eth", "j2.eth"] });

describe("drift check", () => {
  it("passes when ENS and the vault key agree", () => {
    expect(compareDrift(rules(2), jurors([PK.a, PK.b, PK.c]), vaultKey(2)).ok).toBe(true);
  });
  it("fails when the ENS threshold differs from the key", () => {
    const r = compareDrift(rules(3), jurors([PK.a, PK.b, PK.c]), vaultKey(2));
    expect(r.ok).toBe(false);
    expect(r.reasons.join()).toContain("threshold");
  });
  it("fails when a juror key is not on the vault", () => {
    const r = compareDrift(rules(2), jurors([PK.a, PK.b, "02" + "d".repeat(64)]), vaultKey(2));
    expect(r.ok).toBe(false);
    expect(r.reasons.join()).toContain("not on the vault");
  });
  it("fails when the vault key has no juror list", () => {
    expect(compareDrift(rules(2), jurors([PK.a, PK.b, PK.c]), { key: PK.o }).ok).toBe(false);
  });
});

describe("key decoding", () => {
  it("decodes a threshold key list and lists its leaves", () => {
    // ThresholdKey(1) { KeyList [ ecdsa(33 bytes) ] }
    const leaf = Buffer.concat([Buffer.from([0x3a, 33]), Buffer.from(PK.o, "hex")]); // field 7, wire 2
    const keyMsg = Buffer.from([0x0a, leaf.length, ...leaf]);
    const threshold = Buffer.concat([Buffer.from([0x08, 1, 0x12, keyMsg.length]), keyMsg]);
    const root = Buffer.concat([Buffer.from([0x2a, threshold.length]), threshold]);
    const tree = decodeKey(root);
    expect(tree.threshold).toBe(1);
    expect(leafKeys(tree)).toEqual([PK.o]);
  });
});

import { countSignatures } from "./mirror";

describe("signature counting", () => {
  const sig = (hex: string) => ({ public_key_prefix: Buffer.from(hex.slice(0, 12), "hex").toString("base64"), type: "ECDSA_SECP256K1" });
  it("counts only the keys we name, not the operator's creation signature", () => {
    const sched = { signatures: [sig(PK.o), sig(PK.a), sig(PK.b)] };
    expect(countSignatures(sched, [PK.a, PK.b, PK.c])).toBe(2);
  });
  it("is zero when nobody named has signed", () => {
    expect(countSignatures({ signatures: [sig(PK.o)] }, [PK.a, PK.b, PK.c])).toBe(0);
  });
});
