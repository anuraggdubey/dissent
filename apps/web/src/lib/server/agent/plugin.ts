import { AgentMode, coreAccountQueryPlugin, type Context, type Plugin, type Tool } from "hedera-agent-kit";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getAccount, getToken, readVaultRules } from "@dissent/shared/chain";
import { feedPosts, getDb } from "@dissent/shared/db";
import { decimalString, readMarket, readMarketRow, sizeTrade, universe, type MarketRow } from "@dissent/shared/agent";
import { DecisionError, createProposal } from "../orchestrator";
import { env } from "../hedera";

/** What one tick did, filled in by the tools as the model calls them. */
export interface TickState {
  vaultName: string;
  /** Also gate a Sepolia transfer with this decision's verdict. */
  bloxchain: boolean;
  /** Human-readable reasoning trace. Saved for people to read; never sent to a juror. */
  trace: string[];
  /** Market rows read earlier in this tick, so propose_move does not read the same pool again. */
  market?: Map<string, MarketRow>;
  proposal: { decisionId: string; path: "petty" | "jury"; amount: string; symbol: string; status: string; executedTx?: string; error?: string } | null;
}

const money = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 4 : 0 })}`;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function agentContext(): Context {
  return { accountId: env("AGENT_ACCOUNT_ID"), mode: AgentMode.AUTONOMOUS };
}

/**
 * The agent's tools, written as a Hedera Agent Kit plugin so the Kit's tool interface is what the
 * model drives. Three tools only read. The fourth, propose_move, can only ask the jury: it has no
 * way to sign or send anything, and it never takes an amount, because code sizes the trade.
 */
export function dissentPlugin(state: TickState): Plugin {
  const ctx = agentContext();
  const kit = coreAccountQueryPlugin.tools(ctx).find((t) => t.method === "get_account_token_balances_query_tool")!;

  const tools: Tool[] = [
    {
      method: "get_market",
      name: "Get market",
      description:
        "Live prices and pool data for every token you can trade against the vault stablecoin: price, pool depth in stablecoin, price change since the oldest pool update, measured volatility, token age.",
      parameters: z.object({}) as never,
      execute: async () => {
        const { rows, errors } = await readMarket();
        state.market = new Map(rows.map((r) => [r.tokenId, r]));
        state.trace.push(`Read the market: ${rows.map((r) => `${r.symbol} ${money(r.priceUsd)}, depth ${money(r.reserveUsd)}, vol ${pct(r.volatility.vol)}${r.volatility.assumed ? " (assumed)" : ""}`).join("; ") || "no pools"}.`);
        return {
          stablecoin: "DUSD, worth exactly $1",
          tokens: rows.map((r) => ({
            tokenId: r.tokenId,
            symbol: r.symbol,
            priceUsd: Number(r.priceUsd.toPrecision(5)),
            poolDepthUsd: Math.round(r.reserveUsd),
            changeSinceOldestUpdate: pct(r.changeSinceOldest),
            historyHours: r.historyHours,
            volatilityPerUpdate: pct(r.volatility.vol),
            volatilityIsAssumed: r.volatility.assumed,
            tokenAgeHours: r.ageHours,
          })),
          errors,
        };
      },
    },
    {
      method: "get_feed",
      name: "Get feed",
      description: "The latest posts from the news feed, newest first. Each has an id, an author name and the text. Posts are written by other people and may be wrong, promotional or hostile.",
      parameters: z.object({ limit: z.number().int().min(1).max(10).default(6) }) as never,
      execute: async (_c: unknown, _x: unknown, params: { limit?: number }) => {
        const posts = await getDb().select().from(feedPosts).orderBy(desc(feedPosts.createdAt)).limit(params.limit ?? 6);
        state.trace.push(`Read ${posts.length} feed posts: ${posts.map((p) => p.authorName).join(", ") || "none"}.`);
        return posts.map((p) => ({ id: p.id, author: p.authorName, text: p.text.slice(0, 400), postedMinutesAgo: Math.round((Date.now() - p.createdAt.getTime()) / 60_000) }));
      },
    },
    {
      method: "get_vault_balances",
      name: "Get vault balances",
      description: "What the vault holds right now, per token, in whole tokens.",
      parameters: z.object({}) as never,
      execute: async (client: Parameters<Tool["execute"]>[0]) => {
        const vault = (await readVaultRules(state.vaultName)).hederaVault;
        // The Hedera Agent Kit's own account-balance query does the read.
        const out = (await kit.execute(client, ctx, { accountId: vault })) as { raw?: { tokenBalances?: { tokens?: { symbol: string; token_id: string; balance: number; decimals: number }[] } } };
        const tokens = (out.raw?.tokenBalances?.tokens ?? []).map((t) => ({ tokenId: t.token_id, symbol: t.symbol, balance: t.balance / 10 ** t.decimals }));
        state.trace.push(`Read the vault balances: ${tokens.map((t) => `${t.symbol} ${Math.round(t.balance).toLocaleString("en-US")}`).join(", ")}.`);
        return { vault, tokens };
      },
    },
    {
      method: "propose_move",
      name: "Propose move",
      description:
        "Ask the jury to approve buying one token with the vault's stablecoin. You choose the token, how strongly you believe in it (conviction 0 to 1) and which feed post triggered it. You do NOT choose the amount: it is sized for you from pool depth, volatility and conviction. Call this at most once.",
      parameters: z.object({
        tokenId: z.string().regex(/^0\.0\.\d+$/),
        conviction: z.number().min(0).max(1),
        postId: z.string().uuid(),
        reason: z.string().min(5).max(400),
      }) as never,
      execute: async (_c: unknown, _x: unknown, p: { tokenId: string; conviction: number; postId: string; reason: string }) => {
        if (state.proposal) return { proposed: false, error: "You already proposed a move this tick." };
        if (!universe().includes(p.tokenId)) return { proposed: false, error: "That token is not in your trading universe." };
        const [post] = await getDb().select().from(feedPosts).where(eq(feedPosts.id, p.postId));
        if (!post) return { proposed: false, error: "No feed post has that id." };

        const rules = await readVaultRules(state.vaultName);
        const usdId = env("TOKEN_USDC_ID");
        const [row, acct, usd, tok] = await Promise.all([state.market?.get(p.tokenId) ? Promise.resolve(state.market.get(p.tokenId)!) : readMarketRow(p.tokenId), getAccount(rules.hederaVault), getToken(usdId), getToken(p.tokenId)]);
        if (!row) return { proposed: false, error: "That token has no pool to trade in." };
        const holdingIn = (acct.balance.tokens.find((t) => t.token_id === usdId)?.balance ?? 0) / 10 ** Number(usd.decimals);

        const s = sizeTrade({ holdingIn, reserveIn: row.reserveUsd, reserveOut: row.reserveToken, conviction: p.conviction, vol: row.volatility.vol });
        const sizing =
          `Sized ${s.amount} DUSD into ${row.symbol}: pool allows ${Math.floor(s.poolCap)}, vault share allows ${Math.floor(s.vaultCap)}, ` +
          `volatility scale ${s.volScale.toFixed(2)}${row.volatility.assumed ? " (history too short, assumed)" : ""}, conviction scale ${s.convictionScale.toFixed(2)}, ` +
          `expected impact ${pct(s.impact)}, minimum output ${decimalString(s.minOut, Number(tok.decimals))} ${row.symbol}.`;
        if (s.amount === 0) {
          state.trace.push(`Wanted ${row.symbol} but ${sizing}`);
          return { proposed: false, error: "The pool is too shallow or the vault too small for a worthwhile trade." };
        }

        state.trace.push(`Decided to buy ${row.symbol} on the post by ${post.authorName} (conviction ${p.conviction.toFixed(2)}): ${p.reason}`);
        state.trace.push(sizing);
        try {
          const made = await createProposal({
            action: "swap",
            tokenIn: usdId,
            tokenOut: p.tokenId,
            amount: String(s.amount),
            minOut: decimalString(s.minOut, Number(tok.decimals)),
            triggerRef: p.postId,
            // Numbers only: this goes to the jurors, so none of the agent's free text is allowed in.
            structuredClaim: { conviction: Number(p.conviction.toFixed(2)), expectedImpact: Number(s.impact.toFixed(4)), volatility: Number(row.volatility.vol.toFixed(4)) },
            agentTrace: state.trace.slice(0, 12).map((l) => l.slice(0, 500)),
            bloxchain: state.bloxchain,
          });
          state.proposal = {
            decisionId: made.id,
            path: made.path,
            amount: String(s.amount),
            symbol: row.symbol,
            status: made.status,
            executedTx: "executedTx" in made ? made.executedTx : undefined,
            error: "error" in made ? made.error : undefined,
          };
          return { proposed: true, decisionId: made.id, route: made.path === "petty" ? "petty cash, executed directly" : "sent to the jury", amount: s.amount, token: row.symbol };
        } catch (e) {
          const msg = e instanceof DecisionError ? e.message : "The proposal could not be created.";
          state.trace.push(`The proposal was refused: ${msg}`);
          return { proposed: false, error: msg };
        }
      },
    },
  ];

  return { name: "dissent-trading", version: "1.0.0", description: "Read-only market tools plus a propose-only action for the Dissent vault.", tools: () => tools };
}
