import { desc, eq } from "drizzle-orm";
import { ENS_KEYS } from "@dissent/shared/constants";
import { forProposal, getAccount, getToken, leafKeys, mirrorBase, parseMirrorKey, readJuror, readText, readTopic, readVaultRules, type ReadMessage } from "@dissent/shared/chain";
import { readMarketRow } from "@dissent/shared/agent";
import { executions, feedPosts, getDb, proposals, vaults } from "@dissent/shared/db";
import { replayDecision } from "@dissent/shared/verify";
import type { Decision, FeedPost, JurorRole, JurorVote, ReplayEvent, Vault } from "../types";

const ROLES: JurorRole[] = ["chain", "source", "skeptic"];
const parent = () => process.env.ENS_PARENT_NAME ?? "dissent.eth";
export const isDecisionId = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

type Row = typeof proposals.$inferSelect;
type VaultRow = typeof vaults.$inferSelect;

/** Builds the page model of a decision from the database and the messages on its topic. */
async function toDecision(p: Row, vault: VaultRow, msgs: ReadMessage[], cache: { symbols: Map<string, string>; verified: string[] }): Promise<Decision> {
  const symbol = async (id: string | undefined) => {
    if (!id) return "?";
    if (!cache.symbols.has(id)) cache.symbols.set(id, await getToken(id).then((t) => t.symbol).catch(() => id));
    return cache.symbols.get(id)!;
  };
  const claim = (p.structuredClaim ?? {}) as { tokenOut?: string; path?: string };
  const [tin, tout] = await Promise.all([symbol(p.token), symbol(claim.tokenOut ?? p.token)]);

  const uuid = p.triggerRef && /^[0-9a-f-]{36}$/i.test(p.triggerRef) ? p.triggerRef : null;
  const [post] = uuid ? await getDb().select().from(feedPosts).where(eq(feedPosts.id, uuid)) : [];

  const votes: JurorVote[] = [];
  for (const role of ROLES) {
    const commit = msgs.find((m) => m.msg.type === "commit" && m.msg.juror === role);
    const reveal = msgs.find((m) => m.msg.type === "reveal" && m.msg.juror === role);
    const sig = msgs.find((m) => m.msg.type === "signature" && m.msg.juror === role);
    if (!commit || !reveal || commit.msg.type !== "commit" || reveal.msg.type !== "reveal") continue;
    votes.push({
      juror: `${role}.jury.${parent()}`,
      role,
      vote: reveal.msg.vote,
      confidence: reveal.msg.confidence,
      reasons: reveal.msg.reasons,
      flags: reveal.msg.flags,
      commit: commit.msg.commit,
      commitSeq: commit.seq,
      salt: reveal.msg.salt,
      revealSeq: reveal.seq,
      signed: !!sig,
      signTx: sig && sig.msg.type === "signature" ? sig.msg.txId : undefined,
    });
  }

  const noVotes = votes.filter((v) => v.vote === "no");
  const evmClaim = (p.structuredClaim as { bloxchain?: { account: string; txId: string; requestTx: string; amount: string } } | null)?.bloxchain;
  const settledRow = evmClaim ? (await getDb().select().from(executions).where(eq(executions.proposalId, p.id))).find((x) => x.kind === "bloxchain_approve" || x.kind === "bloxchain_cancel") : undefined;
  const petty = claim.path === "petty";
  const status = p.status === "failed" ? "blocked" : p.status;
  return {
    id: p.id,
    vaultName: vault.ensName,
    title: petty ? `Petty cash swap into ${tout}` : `Buy ${tout}`,
    action: p.action === "swap" ? "Swap" : "Transfer",
    amount: Number(p.amount).toLocaleString("en-US", { maximumFractionDigits: 6 }),
    tokenIn: tin,
    tokenOut: tout,
    status,
    createdAt: p.createdAt.toISOString(),
    scheduleId: p.scheduleId ?? "n/a",
    executedTx: p.executedTx ?? undefined,
    trigger: post
      ? { author: post.authorName, verified: cache.verified.includes(post.authorName.toLowerCase()), text: post.text }
      : { author: "none", verified: false, text: petty ? "Routine move inside the petty-cash limit." : "No trigger post is attached to this move." },
    agentTrace: p.agentTrace ? p.agentTrace.split("\n") : [],
    votes,
    signatures: p.signatures,
    proposalSeq: p.hcsSeq ?? 0,
    resultSeq: p.resultSeq ?? p.hcsSeq ?? 0,
    note: petty
      ? "Inside the ENS petty-cash limit, so the agent traded from its own account without a vote."
      : noVotes.length > 0 && votes.length === 3
        ? `${noVotes.length} of 3 jurors voted no. ${noVotes[0]!.role}: ${noVotes[0]!.reasons[0] ?? "no reason given"}`
        : undefined,
    topic: vault.hcsTopic,
    evm: evmClaim
      ? { account: evmClaim.account, requestId: evmClaim.txId, requestTx: evmClaim.requestTx, amount: evmClaim.amount, settled: settledRow ? { action: settledRow.kind === "bloxchain_approve" ? "approve" : "cancel", tx: settledRow.txId ?? "" } : undefined }
      : undefined,
  };
}

async function context(vaultName: string) {
  const verified = (await readText(vaultName, ENS_KEYS.verifiedAgents).catch(() => "")).split(",").map((s) => s.trim().toLowerCase());
  return { symbols: new Map<string, string>(), verified };
}

export async function realDecision(id: string): Promise<Decision | null> {
  const db = getDb();
  const [p] = await db.select().from(proposals).where(eq(proposals.id, id));
  if (!p) return null;
  const [vault] = await db.select().from(vaults).where(eq(vaults.id, p.vaultId));
  if (!vault) return null;
  const msgs = forProposal(await readTopic(vault.hcsTopic, Math.max(1, p.hcsSeq ?? 1)), id);
  return toDecision(p, vault, msgs, await context(vault.ensName));
}

/** The newest decisions of a vault, from one read of its topic. */
export async function realDecisions(vaultName: string, max = 8): Promise<Decision[]> {
  const db = getDb();
  const [vault] = await db.select().from(vaults).where(eq(vaults.ensName, vaultName));
  if (!vault) return [];
  const rows = await db.select().from(proposals).where(eq(proposals.vaultId, vault.id)).orderBy(desc(proposals.createdAt)).limit(max);
  if (rows.length === 0) return [];
  const from = Math.max(1, Math.min(...rows.map((r) => r.hcsSeq ?? Number.MAX_SAFE_INTEGER)));
  const all = await readTopic(vault.hcsTopic, Number.isFinite(from) && from < Number.MAX_SAFE_INTEGER ? from : 1);
  const cache = await context(vault.ensName);
  return Promise.all(rows.map((r) => toDecision(r, vault, forProposal(all, r.id), cache)));
}

export async function realReplay(id: string): Promise<{ decision: Decision; events: ReplayEvent[]; verify: { topic: string; mirror: string; proposalId: string } } | null> {
  const [decision, report] = await Promise.all([realDecision(id), replayDecision(id)]);
  if (!decision || !report) return null;
  return {
    decision,
    events: report.lines.map((l) => ({ seq: l.seq, type: l.type, juror: l.juror, consensusAt: l.consensusAt, summary: l.summary, hash: l.hash, dbHash: l.dbHash })),
    verify: { topic: report.topic, mirror: mirrorBase(), proposalId: id },
  };
}

async function hbarUsd(): Promise<number> {
  try {
    const r = await fetch(`${mirrorBase()}/network/exchangerate`, { cache: "no-store" });
    const j = (await r.json()) as { current_rate: { cent_equivalent: number; hbar_equivalent: number } };
    return j.current_rate.cent_equivalent / j.current_rate.hbar_equivalent / 100;
  } catch {
    return 0;
  }
}

/**
 * The vault as it really is: rules from ENS, the key from the Hedera mirror node, balances from the
 * vault account. The drift badge compares the first two, so editing an ENS record flips it live.
 */
export async function realVault(name: string): Promise<Vault | null> {
  if (name !== `vault.${parent()}`) return null;
  const rules = await readVaultRules(name);
  const records = await Promise.all(rules.jurors.map(readJuror));
  const acct = await getAccount(rules.hederaVault);

  const tree = parseMirrorKey(acct.key);
  const onKey = new Set(leafKeys(tree));
  const inner = tree?.keys?.find((k) => k.threshold !== undefined && (k.keys?.length ?? 0) > 0);
  const hasKey = (pk: string) => {
    const k = pk.toLowerCase().replace(/^0x/, "");
    return !!k && [...onKey].some((x) => x.endsWith(k) || k.endsWith(x));
  };

  const usdId = process.env.TOKEN_USDC_ID;
  const balances: Vault["balances"] = [];
  const hbar = acct.balance.balance / 1e8;
  balances.push({ symbol: "HBAR", amount: hbar, usd: hbar * (await hbarUsd()) });
  for (const t of acct.balance.tokens.filter((x) => x.balance > 0)) {
    const tok = await getToken(t.token_id).catch(() => null);
    if (!tok) continue;
    const amount = t.balance / 10 ** Number(tok.decimals);
    const price = t.token_id === usdId ? 1 : ((await readMarketRow(t.token_id).catch(() => null))?.priceUsd ?? 0);
    balances.push({ symbol: tok.symbol, tokenId: t.token_id, amount, usd: amount * price });
  }

  return {
    name,
    hederaAccount: rules.hederaVault,
    topicId: rules.hcsTopic,
    pettyAccount: process.env.PETTY_ACCOUNT_ID ?? "",
    rules: { limit: rules.limit, threshold: rules.threshold, pettyCap: rules.pettyCap, paused: rules.paused, jurors: rules.jurors },
    keyJurors: records.filter((r) => hasKey(r.pubkey)).map((r) => r.name),
    keyThreshold: inner?.threshold ?? 0,
    balances,
  };
}

export async function realFeed(max = 30): Promise<FeedPost[]> {
  const verified = (await readText(`vault.${parent()}`, ENS_KEYS.verifiedAgents).catch(() => "")).split(",").map((s) => s.trim().toLowerCase());
  const rows = await getDb().select().from(feedPosts).orderBy(desc(feedPosts.createdAt)).limit(max);
  return rows.map((p) => ({
    id: p.id,
    author: p.authorName,
    verified: verified.includes(p.authorName.toLowerCase()),
    text: p.text,
    source: (p.source === "real" || p.source === "demo" || p.source === "red-team" ? p.source : "demo") as FeedPost["source"],
    createdAt: p.createdAt.toISOString(),
  }));
}
