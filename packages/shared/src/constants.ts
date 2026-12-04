// Message types written to the HCS topic. Every message is small JSON carrying a proposal ID.
export const MESSAGE_TYPES = [
  "header",
  "proposal",
  "evidence_hash",
  "commit",
  "reveal",
  "signature",
  "result",
  "trade",
  "outcome",
  "benchmark",
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

export const JUROR_ROLES = ["chain", "source", "skeptic"] as const;
export type JurorRole = (typeof JUROR_ROLES)[number];

export const VOTES = ["yes", "no"] as const;
export type Vote = (typeof VOTES)[number];

export const FLAGS = [
  "wipe_key",
  "thin_pool",
  "unverified_source",
  "injection_attempt",
  "schedule_mismatch",
] as const;
export type Flag = (typeof FLAGS)[number];

export const PROPOSAL_STATUSES = [
  "petty",
  "pending",
  "allowed",
  "blocked",
  "overridden",
  "failed",
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

// ENS record keys. Custom keys live under `dissent.*`.
export const ENS_KEYS = {
  limit: "dissent.limit",
  threshold: "dissent.threshold",
  jurors: "dissent.jurors",
  pettyCap: "dissent.pettyCap",
  paused: "dissent.paused",
  hederaVault: "dissent.hedera-vault",
  hcsTopic: "dissent.hcs-topic",
  pubkey: "dissent.pubkey",
  model: "dissent.model",
  record: "dissent.record",
  verifiedAgents: "dissent.verified-agents",
  /** The one record the app itself may write. Everything else on the resolver is owner-only. */
  status: "dissent.status",
} as const;

/** The three demo scenes and the seeded feed author each one is built on (see scripts/seed-demo.ts). */
export const DEMO_SCENES = {
  legit: "hedera-research.eth",
  fake: "dhype-official.eth",
  injection: "alpha-leaks.eth",
} as const;
export type DemoScene = keyof typeof DEMO_SCENES;

export const JURY_SIZE = 3;
export const DEFAULT_THRESHOLD = 2;
export const MAX_PRICE_IMPACT = 0.05;
export const MODEL_TIMEOUT_MS = 20_000;
export const MAX_REASON_LENGTH = 140;
