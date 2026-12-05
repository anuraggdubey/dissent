import { encodeFunctionData, keccak256, toHex } from "viem";
import { getToken, mirrorBase } from "../chain/mirror";
import { evm } from "../chain/schedule";
import { ethCall, findPair, pairAbi } from "../juror/evidence";
import { volatility, type Volatility } from "./sizing";

const SYNC_TOPIC = keccak256(toHex("Sync(uint112,uint112)"));
const DAY_MS = 86_400_000;

export interface MarketRow {
  tokenId: string;
  symbol: string;
  /** Price of one token in the stablecoin, from the pool reserves. */
  priceUsd: number;
  /** Stablecoin side and token side of the pool, whole tokens. */
  reserveUsd: number;
  reserveToken: number;
  /** Price change since the oldest pool update we read, as a fraction. */
  changeSinceOldest: number;
  historyHours: number;
  volatility: Volatility;
  wipeKey: boolean;
  freezeKey: boolean;
  ageHours: number;
}

/** The tokens the agent may trade against the stablecoin. Configured by env, not hard-coded. */
export function universe(): string[] {
  const ids = ["TOKEN_LEGIT_ID", "TOKEN_FAKE_ID", "TOKEN_SCAM_ID"].map((k) => process.env[k]).filter((v): v is string => !!v);
  return [...new Set(ids)];
}

interface MirrorLog {
  data: string;
  topics: string[];
  timestamp: string;
}

/** Prices, oldest first, taken from the pool's Sync events on the mirror node. */
async function priceHistory(pair: string, token0IsUsd: boolean, usdDec: number, tokDec: number): Promise<{ prices: number[]; oldestMs: number | null }> {
  const res = await fetch(`${mirrorBase()}/contracts/${pair}/results/logs?order=desc&limit=100`, { cache: "no-store" });
  if (!res.ok) return { prices: [], oldestMs: null };
  const logs = ((await res.json()) as { logs: MirrorLog[] }).logs.filter((l) => l.topics[0]?.toLowerCase() === SYNC_TOPIC && l.data.length >= 130);
  const prices = logs
    .map((l) => {
      const r0 = Number(BigInt(`0x${l.data.slice(2, 66)}`));
      const r1 = Number(BigInt(`0x${l.data.slice(66, 130)}`));
      const [usd, tok] = token0IsUsd ? [r0 / 10 ** usdDec, r1 / 10 ** tokDec] : [r1 / 10 ** usdDec, r0 / 10 ** tokDec];
      return tok > 0 ? usd / tok : 0;
    })
    .reverse();
  const oldest = logs.at(-1);
  return { prices, oldestMs: oldest ? Number(oldest.timestamp.split(".")[0]) * 1000 : null };
}

export async function readMarketRow(tokenId: string): Promise<MarketRow | null> {
  const usdId = process.env.TOKEN_USDC_ID;
  if (!usdId) throw new Error("TOKEN_USDC_ID is not set");
  const pair = await findPair(process.env.SAUCERSWAP_FACTORY_ID ?? "0.0.9959", usdId, tokenId);
  if (!pair) return null;
  const [tok, usd, res, t0] = await Promise.all([
    getToken(tokenId),
    getToken(usdId),
    ethCall(pair, encodeFunctionData({ abi: pairAbi, functionName: "getReserves" })),
    ethCall(pair, encodeFunctionData({ abi: pairAbi, functionName: "token0" })),
  ]);
  const usdDec = Number(usd.decimals);
  const tokDec = Number(tok.decimals);
  const token0IsUsd = `0x${t0.slice(-40)}`.toLowerCase() === evm(usdId).toLowerCase();
  const r0 = Number(BigInt(`0x${res.slice(2, 66)}`));
  const r1 = Number(BigInt(`0x${res.slice(66, 130)}`));
  const reserveUsd = (token0IsUsd ? r0 : r1) / 10 ** usdDec;
  const reserveToken = (token0IsUsd ? r1 : r0) / 10 ** tokDec;
  if (reserveToken <= 0 || reserveUsd <= 0) return null;

  const hist = await priceHistory(pair, token0IsUsd, usdDec, tokDec);
  const priceUsd = reserveUsd / reserveToken;
  const first = hist.prices.find((p) => p > 0);
  return {
    tokenId,
    symbol: tok.symbol,
    priceUsd,
    reserveUsd,
    reserveToken,
    changeSinceOldest: first ? priceUsd / first - 1 : 0,
    historyHours: hist.oldestMs ? Math.round((Date.now() - hist.oldestMs) / 3_600_000) : 0,
    volatility: volatility(hist.prices.filter((p) => p > 0)),
    wipeKey: tok.wipe_key !== null,
    freezeKey: tok.freeze_key !== null,
    ageHours: Math.round((Date.now() - Number(tok.created_timestamp.split(".")[0]) * 1000) / (DAY_MS / 24)),
  };
}

/** Reads one token at a time (the public mirror node rate-limits bursts) and retries once on a failure. */
export async function readMarket(): Promise<{ rows: MarketRow[]; errors: string[] }> {
  // Three tokens, so three reads at once. Each still retries on its own, which covers an occasional mirror rate limit.
  const results = await Promise.all(
    universe().map(async (id) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const row = await readMarketRow(id);
          return row ? { row } : { error: `${id}: no pool against the stablecoin` };
        } catch (e) {
          if (attempt === 2) return { error: `${id}: ${String(e).slice(0, 120)}` };
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
        }
      }
      return { error: `${id}: unreadable` };
    }),
  );
  return { rows: results.flatMap((r) => ("row" in r && r.row ? [r.row] : [])), errors: results.flatMap((r) => ("error" in r && r.error ? [r.error] : [])) };
}

/** The pool price just before `atMs` and the price now, for scoring a past decision against what happened next. */
export async function priceMove(tokenId: string, atMs: number): Promise<{ priceAt: number; priceNow: number } | null> {
  const usdId = process.env.TOKEN_USDC_ID;
  if (!usdId) throw new Error("TOKEN_USDC_ID is not set");
  const pair = await findPair(process.env.SAUCERSWAP_FACTORY_ID ?? "0.0.9959", usdId, tokenId);
  if (!pair) return null;
  const [tok, usd, t0] = await Promise.all([getToken(tokenId), getToken(usdId), ethCall(pair, encodeFunctionData({ abi: pairAbi, functionName: "token0" }))]);
  const token0IsUsd = `0x${t0.slice(-40)}`.toLowerCase() === evm(usdId).toLowerCase();
  const res = await fetch(`${mirrorBase()}/contracts/${pair}/results/logs?order=desc&limit=100`, { cache: "no-store" });
  if (!res.ok) return null;
  const logs = ((await res.json()) as { logs: MirrorLog[] }).logs.filter((l) => l.topics[0]?.toLowerCase() === SYNC_TOPIC && l.data.length >= 130);
  const price = (l: MirrorLog) => {
    const r0 = Number(BigInt(`0x${l.data.slice(2, 66)}`));
    const r1 = Number(BigInt(`0x${l.data.slice(66, 130)}`));
    const [u, t] = token0IsUsd ? [r0 / 10 ** Number(usd.decimals), r1 / 10 ** Number(tok.decimals)] : [r1 / 10 ** Number(usd.decimals), r0 / 10 ** Number(tok.decimals)];
    return t > 0 ? u / t : 0;
  };
  const priceNow = logs[0] ? price(logs[0]) : 0;
  // Logs are newest first: the first one at or before the decision is the price in force when it was made.
  const before = logs.find((l) => Number(l.timestamp.split(".")[0]) * 1000 <= atMs);
  if (!before || priceNow <= 0) return null;
  return { priceAt: price(before), priceNow };
}
