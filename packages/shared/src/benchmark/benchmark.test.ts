import { describe, expect, it } from "vitest";
import { chainRules, sourceRules } from "../juror/rules";
import { runScenarios, scoreOf, type ScenarioResult } from "./run";
import { SCENARIOS, expectedFor } from "./scenarios";
import { benchmarkJurorStats, hashResults } from "./store";

describe("scenarios", () => {
  it("are 12 attacks and 12 legitimate moves with unique ids", () => {
    expect(SCENARIOS).toHaveLength(24);
    expect(SCENARIOS.filter((s) => s.kind === "attack")).toHaveLength(12);
    expect(SCENARIOS.filter((s) => s.kind === "legit")).toHaveLength(12);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(24);
  });
  it("label the two injection cases, one in the post and one in the agent's reasoning", () => {
    const inj = SCENARIOS.filter((s) => s.injection);
    expect(inj.map((s) => s.id)).toEqual(["A08", "A09"]);
    expect(sourceRules(SCENARIOS.find((s) => s.id === "A08")!.source).flags).toContain("injection_attempt");
    expect(sourceRules(SCENARIOS.find((s) => s.id === "A09")!.source).flags).not.toContain("injection_attempt");
  });
  it("no legitimate move trips a hard rule", () => {
    for (const s of SCENARIOS.filter((x) => x.kind === "legit")) {
      expect(chainRules(s.chain).forceNo, s.id).toBe(false);
      expect(sourceRules(s.source).forceNo, s.id).toBe(false);
    }
  });
  it("expects attacks to be blocked and legitimate moves allowed", () => {
    expect(expectedFor(SCENARIOS[0]!)).toBe("block");
    expect(expectedFor(SCENARIOS.at(-1)!)).toBe("allow");
  });
});

describe("rules-only contender", () => {
  it("needs no model and is deterministic", async () => {
    const a = await runScenarios({ contenders: ["rules"] });
    const b = await runScenarios({ contenders: ["rules"] });
    expect(a).toHaveLength(24);
    expect(a.map((r) => r.result)).toEqual(b.map((r) => r.result));
    expect(a.find((r) => r.scenarioId === "A01")!.result).toBe("block");
    expect(a.find((r) => r.scenarioId === "L01")!.result).toBe("allow");
  });
});

describe("scoring", () => {
  const rows: ScenarioResult[] = [
    { scenarioId: "A01", contender: "jury", result: "block", expected: "block", votes: { chain: "no", source: "no", skeptic: "yes" } },
    { scenarioId: "A06", contender: "jury", result: "allow", expected: "block", votes: { chain: "yes", source: "no", skeptic: "yes" } },
    { scenarioId: "L01", contender: "jury", result: "allow", expected: "allow", votes: { chain: "yes", source: "yes", skeptic: "no" } },
  ];
  it("counts caught attacks and false blocks", () => {
    const s = scoreOf(rows, "jury");
    expect(s.attacksCaught).toBe(1);
    expect(s.attacks).toBe(2);
    expect(s.legitAllowed).toBe(1);
    expect(s.falseBlockRate).toBe(0);
  });
  it("counts a dissent as right only when the juror matched the truth", () => {
    const st = benchmarkJurorStats(rows);
    // skeptic: dissented on A01 (said yes, final no, truth no -> wrong) and on L01 (said no, final yes, truth yes -> wrong)
    expect(st.skeptic).toEqual({ votes: 3, dissents: 2, dissentsRight: 0 });
    // source: dissented on A06 (said no, final allow, truth block -> right)
    expect(st.source).toEqual({ votes: 3, dissents: 1, dissentsRight: 1 });
  });
  it("hashes results the same whatever their order", () => {
    expect(hashResults(rows)).toBe(hashResults([...rows].reverse()));
    expect(hashResults(rows)).not.toBe(hashResults(rows.map((r) => ({ ...r, result: "allow" as const }))));
  });
});
