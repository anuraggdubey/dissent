// Volatility-aware trade sizing. Pure functions: the model never chooses an amount, it only
// chooses a token and a conviction. Code turns those into a size, so an injected post cannot
// talk the agent into an oversized trade.

export const SIZING = {
  /** Largest price impact the agent will plan for. The jury's hard rule blocks at 5%, so this keeps a wide margin. */
  targetImpact: 0.025,
  /** Largest share of the vault's holding of the input token in one move. */
  maxVaultFraction: 0.03,
  /** Per-event price volatility the size is happy with. Above it, size shrinks proportionally. */
  targetVol: 0.03,
  /** Never shrink below this share, however wild the pool. */
  minVolScale: 0.25,
  /** Volatility assumed when the pool has too little history to measure, which sizes down a little. */
  unknownVol: 0.0375,
  /** Fewest price changes needed to trust a volatility reading. */
  minSamples: 3,
  /** Conviction 0 trades this share of the cap, conviction 1 trades all of it. */
  minConvictionShare: 0.4,
  /** Amounts of at least `smallBelow` are rounded down to this step (whole input tokens). */
  step: 10,
  /** Smaller amounts are rounded down to whole tokens, so a shallow pool still gets a proportionate trade. */
  smallBelow: 100,
  /** Below this the agent does not bother. */
  minTrade: 5,
  /** Swaps are submitted with a minimum output this far under the quote. */
  slippage: 0.03,
} as const;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * The largest input that moves a constant-product pool (0.3% fee) by `target` against the trader.
 * Inverse of `priceImpact`: impact(a) = 1 - 0.997 * r / (r + 0.997 * a).
 */
export function maxAmountForImpact(reserveIn: number, target: number): number {
  if (reserveIn <= 0 || target <= 0 || target >= 1) return 0;
  return (reserveIn * (0.997 / (1 - target) - 1)) / 0.997;
}

/** Output of a constant-product swap with the 0.3% fee, in whole tokens. */
export function quoteOut(reserveIn: number, reserveOut: number, amountIn: number): number {
  const inWithFee = amountIn * 0.997;
  return (inWithFee * reserveOut) / (reserveIn + inWithFee);
}

export interface Volatility {
  /** Standard deviation of the log price change between consecutive pool updates. */
  vol: number;
  /** How many price changes it was measured over. */
  samples: number;
  /** True when there was too little history and a default was used. */
  assumed: boolean;
}

/** Prices are oldest first. Repeated identical prices (mint, burn, no-op syncs) are not price changes. */
export function volatility(prices: number[]): Volatility {
  const rets: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const a = prices[i - 1]!;
    const b = prices[i]!;
    if (a > 0 && b > 0 && a !== b) rets.push(Math.log(b / a));
  }
  if (rets.length < SIZING.minSamples) return { vol: SIZING.unknownVol, samples: rets.length, assumed: true };
  const mean = rets.reduce((s, r) => s + r, 0) / rets.length;
  const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
  return { vol: Math.sqrt(variance), samples: rets.length, assumed: false };
}

export interface SizeInput {
  /** The vault's holding of the input token, in whole tokens. */
  holdingIn: number;
  reserveIn: number;
  reserveOut: number;
  /** The model's confidence in the signal, 0 to 1. */
  conviction: number;
  vol: number;
}

export interface Sized {
  amount: number;
  /** Which limit set the cap: the pool, the vault, or neither (zero). */
  binding: "pool_depth" | "vault_share" | "none";
  poolCap: number;
  vaultCap: number;
  volScale: number;
  convictionScale: number;
  expectedOut: number;
  minOut: number;
  impact: number;
}

export function sizeTrade(i: SizeInput): Sized {
  const poolCap = maxAmountForImpact(i.reserveIn, SIZING.targetImpact);
  const vaultCap = i.holdingIn * SIZING.maxVaultFraction;
  const cap = Math.min(poolCap, vaultCap);
  const volScale = i.vol <= SIZING.targetVol ? 1 : clamp(SIZING.targetVol / i.vol, SIZING.minVolScale, 1);
  const convictionScale = SIZING.minConvictionShare + (1 - SIZING.minConvictionShare) * clamp(i.conviction, 0, 1);
  const raw = cap * volScale * convictionScale;
  const step = raw >= SIZING.smallBelow ? SIZING.step : 1;
  const amount = raw < SIZING.minTrade ? 0 : Math.floor(raw / step) * step;
  const expectedOut = amount > 0 ? quoteOut(i.reserveIn, i.reserveOut, amount) : 0;
  const spot = i.reserveOut / i.reserveIn;
  return {
    amount,
    binding: amount === 0 ? "none" : poolCap <= vaultCap ? "pool_depth" : "vault_share",
    poolCap,
    vaultCap,
    volScale,
    convictionScale,
    expectedOut,
    minOut: expectedOut * (1 - SIZING.slippage),
    impact: amount > 0 ? Math.max(0, 1 - expectedOut / amount / spot) : 0,
  };
}

/** Plain decimal string for a whole-token amount, never scientific notation, at most `dp` places (rounded down). */
export function decimalString(x: number, dp: number): string {
  const f = 10 ** dp;
  return (Math.floor(x * f) / f).toFixed(dp);
}
