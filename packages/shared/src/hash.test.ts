import { describe, expect, it } from "vitest";
import { hashReasons, makeCommit, newSalt, verifyReveal } from "./hash";

const base = { vote: "yes" as const, confidence: 0.8, reasonsHash: hashReasons(["ok"]), salt: "s1" };

describe("commit and reveal", () => {
  it("accepts a matching reveal", () => {
    expect(verifyReveal(makeCommit(base), base)).toBe(true);
  });
  it("rejects a wrong salt", () => {
    expect(verifyReveal(makeCommit(base), { ...base, salt: "s2" })).toBe(false);
  });
  it("rejects a changed vote", () => {
    expect(verifyReveal(makeCommit(base), { ...base, vote: "no" })).toBe(false);
  });
  it("makes unique salts", () => {
    expect(newSalt()).not.toBe(newSalt());
  });
});
