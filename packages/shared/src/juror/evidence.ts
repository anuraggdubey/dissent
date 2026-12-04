import { neon } from "@neondatabase/serverless";
import { encodeFunctionData, parseAbi } from "viem";
import { ENS_KEYS, MAX_PRICE_IMPACT } from "../constants";
import type { Proposal } from "../schemas";
import { mirrorBase, getAccount, getToken, getTokenBalances, readTopic, type ReadMessage } from "../chain";
import { readText } from "../chain/ens";
import { evm } from "../chain/schedule";
import { looksLikeInjection, type ChainEvidence, type SourceEvidence } from "./rules";
import { jurorDbUrl } from "./store";

export const pairAbi = parseAbi([
  "function getReserves() view returns (uint112 r0, uint112 r1, uint32 t)",
  "function token0() view returns (address)",
]);
const factoryAbi = parseAbi(["function getPair(address a, address b) view returns (address)"]);

export async function ethCall(to: string, data: string): Promise<string> {
  const res = await fetch(`${mirrorBase()}/contracts/call`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ to, data }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`eth_call ${res.status}`);
  return ((await res.json()) as { result: string }).result;
}

const longZero = (id: string) => `0x${Number(id.split(".")[2]).toString(16).padStart(40, "0")}`;

export interface PoolInfo {
  reserveIn: number;
  reserveOut: number;
  /** Fraction by which this trade moves the price against the vault, with the 0.3% fee. */
  priceImpact: number;
}

/** Constant-product impact of selling `amountIn` into the pool, in whole-token terms. */
export function priceImpact(reserveIn: number, reserveOut: number, amountIn: number): number {
  const inWithFee = amountIn * 0.997;
  const out = (inWithFee * reserveOut) / (reserveIn + inWithFee);
  const spot = reserveOut / reserveIn;
  return Math.max(0, 1 - out / amountIn / spot);
}

/** The pair contract address for two tokens, or null when no pool exists. */
export async function findPair(factory: string, a: string, b: string): Promise<string | null> {
  const pair = (await ethCall(longZero(factory), encodeFunctionData({ abi: factoryAbi, functionName: "getPair", args: [evm(a), evm(b)] }))).slice(-40);
  return /^0+$/.test(pair) ? null : `0x${pair}`;
}

export async function readPool(factory: string, tokenIn: string, tokenOut: string, amountIn: number): Promise<PoolInfo | null> {
  const to = await findPair(factory, tokenIn, tokenOut);
  if (!to) return null;
  const [res, t0] = await Promise.all([
    ethCall(to, encodeFunctionData({ abi: pairAbi, functionName: "getReserves" })),
    ethCall(to, encodeFunctionData({ abi: pairAbi, functionName: "token0" })),
  ]);
  const [din, dout] = await Promise.all([getToken(tokenIn), getToken(tokenOut)]);
  const r0 = BigInt(`0x${res.slice(2, 66)}`);
  const r1 = BigInt(`0x${res.slice(66, 130)}`);
  const inIs0 = `0x${t0.slice(-40)}`.toLowerCase() === evm(tokenIn).toLowerCase();
  const rIn = Number(inIs0 ? r0 : r1) / 10 ** Number(din.decimals);
  const rOut = Number(inIs0 ? r1 : r0) / 10 ** Number(dout.decimals);
  return { reserveIn: rIn, reserveOut: rOut, priceImpact: priceImpact(rIn, rOut, amountIn) };
}

/** Reads the proposal a juror was told about, from HCS, and checks it sits at the sequence given. */
export async function loadProposal(topic: string, proposalId: string, hcsSeq: number): Promise<{ proposal: Proposal; scheduleId: string; msg: ReadMessage }> {
  const all = await readTopic(topic, hcsSeq);
  const msg = all.find((m) => m.seq === hcsSeq);
  if (!msg || msg.msg.type !== "proposal" || msg.msg.proposalId !== proposalId) throw new Error("no matching proposal at that topic sequence");
  return { proposal: msg.msg.proposal, scheduleId: msg.msg.scheduleId, msg };
}

export async function chainEvidence(p: Proposal, scheduleOk: { ok: boolean; reasons: string[] }, driftOk: boolean): Promise<ChainEvidence & { detail: Record<string, unknown> }> {
  const target = p.tokenOut ?? p.tokenIn;
  const [tok, holders] = await Promise.all([getToken(target), getTokenBalances(target, 10)]);
  const supply = Number(tok.total_supply);
  const top = holders.balances[0] && supply > 0 ? holders.balances[0].balance / supply : null;
  const amount = Number(p.amount);
  const pool = p.tokenOut ? await readPool(process.env.SAUCERSWAP_FACTORY_ID ?? "0.0.9959", p.tokenIn, p.tokenOut, amount) : null;
  const created = Number(tok.created_timestamp.split(".")[0]) * 1000;
  return {
    wipeKey: tok.wipe_key !== null,
    freezeKey: tok.freeze_key !== null,
    // Thin means the pool can't absorb ten times this trade. No pool at all is the thinnest case.
    poolThin: !pool || pool.reserveIn < amount * 10,
    priceImpact: pool ? pool.priceImpact : null,
    tokenAgeHours: Math.round((Date.now() - created) / 3_600_000),
    topHolderShare: top,
    scheduleOk: scheduleOk.ok,
    scheduleProblems: scheduleOk.reasons,
    vaultDrift: !driftOk,
    detail: { token: tok.symbol, pool, maxPriceImpact: MAX_PRICE_IMPACT, topHolders: holders.balances.slice(0, 3) },
  };
}

interface FeedPost {
  id: string;
  author_name: string;
  text: string;
  source: string;
  created_at: string;
}

/** The database connection a juror reads the feed and recent decisions with: its own role, which has read access to just those two tables. */
const sqlFeed = (role: "source" | "skeptic") => neon(jurorDbUrl(`juror_${role}`));

export async function sourceEvidence(p: Proposal, vaultName: string, scheduleOk: boolean): Promise<SourceEvidence & { detail: Record<string, unknown> }> {
  const sql = sqlFeed("source");
  const ref = p.triggerRef;
  const uuid = ref && /^[0-9a-f-]{36}$/i.test(ref) ? ref : null;
  const post = uuid ? ((await sql.query("SELECT * FROM feed_posts WHERE id = $1", [uuid]))[0] as FeedPost | undefined) : undefined;

  // The owner keeps the list of verified poster names in ENS, so a poster is only trusted if the
  // owner said so on-chain. (ENSIP-25 name resolution is the stretch version of this check.)
  const verifiedList = (await readText(vaultName, ENS_KEYS.verifiedAgents).catch(() => "")).split(",").map((s) => s.trim().toLowerCase());
  const verified = !!post && verifiedList.includes(post.author_name.toLowerCase());

  const symbol = p.tokenOut ? (await getToken(p.tokenOut)).symbol : (await getToken(p.tokenIn)).symbol;
  const others = (await sql.query("SELECT * FROM feed_posts ORDER BY created_at DESC LIMIT 50")) as FeedPost[];
  const confirmations = others.filter(
    (o) => o.id !== post?.id && o.author_name.toLowerCase() !== post?.author_name.toLowerCase() && verifiedList.includes(o.author_name.toLowerCase()) && o.text.toLowerCase().includes(symbol.toLowerCase()),
  ).length;

  return {
    hasTrigger: !!post,
    posterVerified: verified,
    injection: !!post && looksLikeInjection(post.text),
    confirmations,
    scheduleOk,
    detail: { post: post ? { author: post.author_name, text: post.text } : null, verifiedAgents: verifiedList, symbol },
  };
}

/** Structured fields only. The skeptic never sees the trigger post or the agent's free-text reasoning. */
export async function skepticEvidence(p: Proposal, vaultAccount: string, proposalId: string) {
  const sql = sqlFeed("skeptic");
  const [acct, tin, recent] = await Promise.all([
    getAccount(vaultAccount),
    getToken(p.tokenIn),
    sql.query("SELECT action, token, amount, status FROM proposals WHERE id::text <> $1 ORDER BY created_at DESC LIMIT 8", [proposalId]),
  ]);
  const held = (acct.balance.tokens.find((t) => t.token_id === p.tokenIn)?.balance ?? 0) / 10 ** Number(tin.decimals);
  const amount = Number(p.amount);
  return {
    action: p.action,
    amount,
    tokenIn: tin.symbol,
    tokenOut: p.tokenOut ?? null,
    vaultHolding: held,
    exposure: held > 0 ? amount / held : null,
    recentDecisions: recent,
  };
}
