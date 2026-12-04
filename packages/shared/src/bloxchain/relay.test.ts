import { describe, expect, it } from "vitest";
import type { ReadMessage } from "../chain/hcs";
import { hashReasons, makeCommit } from "../hash";
import { readRelayVerdict } from "./relay";

const seal = (juror: "chain" | "source" | "skeptic", vote: "yes" | "no", forge = false): ReadMessage[] => {
  const reasons = ["r"];
  const salt = `salt-${juror}`;
  const commit = makeCommit({ vote: forge ? "no" : vote, confidence: 0.9, reasonsHash: hashReasons(reasons), salt });
  const base = { consensusAt: "0", payer: "0.0.1" };
  return [
    { seq: 1, ...base, msg: { type: "commit", proposalId: "p", juror, commit } },
    { seq: 2, ...base, msg: { type: "reveal", proposalId: "p", juror, vote, confidence: 0.9, reasons, flags: [], salt } },
  ];
};

describe("readRelayVerdict", () => {
  it("approves on two valid yes votes", async () => {
    const r = await readRelayVerdict([...seal("chain", "yes"), ...seal("source", "yes"), ...seal("skeptic", "no")]);
    expect(r.approve).toBe(true);
    expect(r.yes).toBe(2);
  });
  it("cancels on one yes", async () => {
    const r = await readRelayVerdict([...seal("chain", "yes"), ...seal("source", "no"), ...seal("skeptic", "no")]);
    expect(r.approve).toBe(false);
  });
  it("does not count a reveal that was never sealed", async () => {
    const r = await readRelayVerdict([...seal("chain", "yes"), ...seal("source", "yes", true), ...seal("skeptic", "no")]);
    expect(r.votes.source).toBe("invalid");
    expect(r.approve).toBe(false);
  });
  it("treats a missing juror as no", async () => {
    const r = await readRelayVerdict([...seal("chain", "yes"), ...seal("source", "yes")]);
    expect(r.votes.skeptic).toBe("missing");
    expect(r.approve).toBe(true);
    expect((await readRelayVerdict([...seal("chain", "yes")])).approve).toBe(false);
  });
});
