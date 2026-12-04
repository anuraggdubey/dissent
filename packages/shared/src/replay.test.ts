import { describe, expect, it } from "vitest";
import { makeCommit, hashReasons, sha256Hex } from "./hash";
import { canonical, commitOf, hashLines, tupleOf } from "./replay";

const sha = async (s: string) => sha256Hex(s);

describe("canonical", () => {
  it("ignores key order and keeps arrays ordered", () => {
    expect(canonical({ b: 1, a: [2, 1] })).toBe(canonical({ a: [2, 1], b: 1 }));
    expect(canonical({ a: [1, 2] })).not.toBe(canonical({ a: [2, 1] }));
  });
  it("treats undefined as null", () => {
    expect(canonical({ a: undefined })).toBe(canonical({ a: null }));
  });
});

describe("commitOf", () => {
  it("matches the commit the jurors seal with", async () => {
    const r = { vote: "yes" as const, confidence: 0.9, reasons: ["clean token", "deep pool"], salt: "abc123" };
    expect(await commitOf(r, sha)).toBe(makeCommit({ vote: r.vote, confidence: r.confidence, reasonsHash: hashReasons(r.reasons), salt: r.salt }));
  });
});

describe("hashLines", () => {
  const reveal = { vote: "no", confidence: 0.8, reasons: ["thin pool"], flags: ["thin_pool"], salt: "s1" };
  const commit = makeCommit({ vote: "no", confidence: 0.8, reasonsHash: hashReasons(reveal.reasons), salt: "s1" });
  const lines = (r = reveal) => [
    { seq: 1, msg: { type: "commit", proposalId: "p", juror: "chain", commit } },
    { seq: 2, msg: { type: "reveal", proposalId: "p", juror: "chain", ...r } },
  ];

  it("marks a reveal sealed when it matches its commit", async () => {
    const h = await hashLines(lines(), sha);
    expect(h.get(2)).toBe(await sha(canonical(tupleOf({ type: "reveal", juror: "chain", ...reveal }, true)!)));
  });

  it("gives a different hash when the revealed vote was never sealed", async () => {
    const ok = await hashLines(lines(), sha);
    const forged = await hashLines(lines({ ...reveal, vote: "yes" }), sha);
    expect(forged.get(2)).not.toBe(ok.get(2));
  });

  it("changes when any revealed field changes", async () => {
    const a = await hashLines(lines(), sha);
    const b = await hashLines(lines({ ...reveal, reasons: ["something else"] }), sha);
    expect(a.get(2)).not.toBe(b.get(2));
  });

  it("skips message types it does not know", async () => {
    const h = await hashLines([{ seq: 9, msg: { type: "benchmark", proposalId: "p" } }], sha);
    expect(h.size).toBe(0);
  });
});
