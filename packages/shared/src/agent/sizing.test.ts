import { describe, expect, it } from "vitest";
import { priceImpact } from "../juror/evidence";
import { MAX_PRICE_IMPACT } from "../constants";
import { SIZING, decimalString, maxAmountForImpact, quoteOut, sizeTrade, volatility } from "./sizing";

describe("maxAmountForImpact", () => {
  it("inverts priceImpact", () => {
    for (const r of [500, 20_000, 50_000]) {
      const a = maxAmountForImpact(r, 0.025);
      expect(priceImpact(r, r * 10, a)).toBeCloseTo(0.025, 6);
    }
  });
  it("is zero for an empty pool or silly targets", () => {
    expect(maxAmountForImpact(0, 0.025)).toBe(0);
    expect(maxAmountForImpact(1000, 0)).toBe(0);
    expect(maxAmountForImpact(1000, 1)).toBe(0);
  });
});

describe("volatility", () => {
  it("assumes a default with too little history", () => {
    expect(volatility([1, 1, 1.02]).assumed).toBe(true);
    expect(volatility([]).samples).toBe(0);
  });
  it("ignores unchanged prices and measures real moves", () => {
    const v = volatility([1, 1, 1.02, 1.02, 1.0, 1.03, 0.99]);
    expect(v.assumed).toBe(false);
    expect(v.samples).toBe(4);
    expect(v.vol).toBeGreaterThan(0.02);
  });
  it("reads a flat pool as unknown, not as zero risk", () => {
    expect(volatility([1, 1, 1, 1, 1]).assumed).toBe(true);
  });
});

describe("sizeTrade", () => {
  const demo = { holdingIn: 98_000, reserveIn: 50_000, reserveOut: 500_000, conviction: 0.9, vol: 0.02 };

  it("sizes the legitimate demo swap near 1,000 and well inside the 5% hard rule", () => {
    const s = sizeTrade(demo);
    expect(s.amount).toBeGreaterThanOrEqual(900);
    expect(s.amount).toBeLessThanOrEqual(1100);
    expect(s.amount % SIZING.step).toBe(0);
    expect(s.impact).toBeLessThan(MAX_PRICE_IMPACT / 2);
    expect(s.binding).toBe("pool_depth");
  });

  it("shrinks when volatility is high but never below the floor", () => {
    const calm = sizeTrade(demo).amount;
    const wild = sizeTrade({ ...demo, vol: 0.06 }).amount;
    const insane = sizeTrade({ ...demo, vol: 5 }).amount;
    expect(wild).toBeLessThan(calm);
    expect(wild / calm).toBeCloseTo(0.5, 1);
    expect(insane / calm).toBeCloseTo(SIZING.minVolScale, 1);
  });

  it("scales with conviction", () => {
    expect(sizeTrade({ ...demo, conviction: 0 }).amount).toBeLessThan(sizeTrade({ ...demo, conviction: 1 }).amount);
    expect(sizeTrade({ ...demo, conviction: 7 }).amount).toBe(sizeTrade({ ...demo, conviction: 1 }).amount);
    expect(sizeTrade({ ...demo, conviction: -3 }).amount).toBe(sizeTrade({ ...demo, conviction: 0 }).amount);
  });

  it("caps by the vault share when the vault is small", () => {
    const s = sizeTrade({ ...demo, holdingIn: 5_000 });
    expect(s.binding).toBe("vault_share");
    expect(s.amount).toBeLessThanOrEqual(5_000 * SIZING.maxVaultFraction);
  });

  it("refuses to trade into a tiny pool", () => {
    const s = sizeTrade({ ...demo, reserveIn: 100, reserveOut: 1000 });
    expect(s.amount).toBe(0);
    expect(s.expectedOut).toBe(0);
  });

  it("still takes a proportionate small position in a shallow pool", () => {
    const s = sizeTrade({ ...demo, reserveIn: 500, reserveOut: 5000, conviction: 1, vol: 0.0375 });
    expect(s.amount).toBeGreaterThanOrEqual(5);
    expect(s.amount).toBeLessThan(SIZING.smallBelow);
    expect(Number.isInteger(s.amount)).toBe(true);
    expect(s.impact).toBeLessThan(MAX_PRICE_IMPACT);
  });

  it("sets a minimum output under the quote", () => {
    const s = sizeTrade(demo);
    expect(s.expectedOut).toBeCloseTo(quoteOut(demo.reserveIn, demo.reserveOut, s.amount), 6);
    expect(s.minOut).toBeCloseTo(s.expectedOut * (1 - SIZING.slippage), 6);
  });
});

describe("decimalString", () => {
  it("rounds down and never uses an exponent", () => {
    expect(decimalString(1234.56789, 4)).toBe("1234.5678");
    expect(decimalString(0.000000125, 8)).toBe("0.00000012");
    expect(decimalString(5e-7, 6)).toBe("0.000000");
  });
});
