import {
  doublePrecision,
  integer,
  jsonb,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  bigint,
} from "drizzle-orm/pg-core";

const now = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const vaults = pgTable("vaults", {
  id: uuid("id").primaryKey().defaultRandom(),
  ensName: text("ens_name").notNull().unique(),
  hederaAccount: text("hedera_account").notNull(),
  pettyAccount: text("petty_account"),
  tradingAccount: text("trading_account"),
  hcsTopic: text("hcs_topic").notNull(),
  bloxchainAccount: text("bloxchain_account"),
  createdAt: now(),
});

export const jurors = pgTable("jurors", {
  id: uuid("id").primaryKey().defaultRandom(),
  ensName: text("ens_name").notNull().unique(),
  role: text("role", { enum: ["chain", "source", "skeptic"] }).notNull(),
  model: text("model"),
  fallbackModel: text("fallback_model"),
  endpoint: text("endpoint"),
  hederaPublicKey: text("hedera_public_key"),
  evmAddress: text("evm_address"),
  uaid: text("uaid"),
});

export const proposals = pgTable("proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  vaultId: uuid("vault_id").references(() => vaults.id).notNull(),
  chain: text("chain", { enum: ["hedera", "sepolia"] }).notNull().default("hedera"),
  action: text("action").notNull(),
  token: text("token").notNull(),
  amount: text("amount").notNull(),
  structuredClaim: jsonb("structured_claim_json").notNull(),
  agentTrace: text("agent_trace"),
  triggerRef: text("trigger_ref"),
  status: text("status", {
    enum: ["petty", "pending", "allowed", "blocked", "overridden", "failed"],
  })
    .notNull()
    .default("pending"),
  scheduleId: text("schedule_id"),
  step: integer("step").notNull().default(0),
  hcsSeq: bigint("hcs_seq", { mode: "number" }),
  resultSeq: bigint("result_seq", { mode: "number" }),
  signatures: integer("signatures").notNull().default(0),
  executedTx: text("executed_tx"),
  /** Lease so two callers cannot run the same step at once. */
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  error: text("error"),
  createdAt: now(),
});

export const votesView = pgTable("votes_view", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").references(() => proposals.id).notNull(),
  jurorId: uuid("juror_id").references(() => jurors.id).notNull(),
  commitHash: text("commit_hash"),
  commitSeq: bigint("commit_seq", { mode: "number" }),
  vote: text("vote", { enum: ["yes", "no"] }),
  confidence: doublePrecision("confidence"),
  reasons: jsonb("reasons_json"),
  flags: jsonb("flags"),
  revealSeq: bigint("reveal_seq", { mode: "number" }),
  signTxId: text("sign_tx_id"),
  timedOut: boolean("timed_out").notNull().default(false),
});

export const executions = pgTable("executions", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").references(() => proposals.id).notNull(),
  kind: text("kind", {
    enum: ["release", "swap", "bloxchain_approve", "bloxchain_cancel", "settle"],
  }).notNull(),
  txId: text("tx_id"),
  status: text("status").notNull(),
  createdAt: now(),
});

export const outcomes = pgTable("outcomes", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id").references(() => proposals.id).notNull(),
  source: text("source", { enum: ["benchmark", "live"] }).notNull(),
  priceAtDecision: doublePrecision("price_at_decision"),
  priceLater: doublePrecision("price_later"),
  dropPct: doublePrecision("drop_pct"),
  label: text("label"),
  scoredAt: timestamp("scored_at", { withTimezone: true }),
});

export const benchmarkRuns = pgTable("benchmark_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  contender: text("contender", { enum: ["jury", "single", "rules"] }).notNull(),
  scenarioId: text("scenario_id").notNull(),
  expected: text("expected", { enum: ["allow", "block"] }).notNull(),
  result: text("result", { enum: ["allow", "block"] }).notNull(),
  hcsHash: text("hcs_hash"),
  createdAt: now(),
});

export const jurorStats = pgTable("juror_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  jurorId: uuid("juror_id").references(() => jurors.id).notNull(),
  source: text("source", { enum: ["benchmark", "live"] }).notNull(),
  votes: integer("votes").notNull().default(0),
  dissents: integer("dissents").notNull().default(0),
  dissentsRight: integer("dissents_right").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const feedPosts = pgTable("feed_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorName: text("author_name").notNull(),
  text: text("text").notNull(),
  source: text("source").notNull(),
  createdAt: now(),
});

// Each juror keeps its own votes in its own Postgres schema, with its own role.
// The schema name comes from JUROR_SCHEMA (juror_chain, juror_source, juror_skeptic).
export function jurorSchema(name: string) {
  const s = pgSchema(name);
  return {
    schema: s,
    votes: s.table("votes", {
      proposalId: text("proposal_id").primaryKey(),
      bundleJson: jsonb("bundle_json"),
      bundleHash: text("bundle_hash"),
      commitHash: text("commit_hash"),
      commitSeq: bigint("commit_seq", { mode: "number" }),
      vote: text("vote", { enum: ["yes", "no"] }),
      confidence: doublePrecision("confidence"),
      reasonsJson: jsonb("reasons_json"),
      flags: jsonb("flags"),
      salt: text("salt"),
      revealSeq: bigint("reveal_seq", { mode: "number" }),
      signTxId: text("sign_tx_id"),
      timedOut: boolean("timed_out").notNull().default(false),
    }),
  };
}
