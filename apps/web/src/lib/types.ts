import type { Flag, JurorRole, Vote } from "@dissent/shared/constants";

export type { Flag, JurorRole, Vote };
export type DecisionStatus = "allowed" | "blocked" | "pending" | "petty" | "overridden";

export interface Balance {
  symbol: string;
  tokenId?: string;
  amount: number;
  usd: number;
}

export interface Vault {
  name: string;
  hederaAccount: string;
  topicId: string;
  pettyAccount: string;
  rules: { limit: number; threshold: number; pettyCap: number; paused: boolean; jurors: string[] };
  /** What the vault's real Hedera key says, compared against the ENS records. */
  keyJurors: string[];
  keyThreshold: number;
  balances: Balance[];
}

export interface Juror {
  name: string;
  role: JurorRole;
  tagline: string;
  model: string;
  company: string;
  accountId: string;
  pubkey: string;
  uaid: string;
  endpoint: string;
  sees: string[];
  stats: { source: "benchmark" | "live"; votes: number; dissents: number; dissentsRight: number }[];
}

export interface JurorVote {
  juror: string;
  role: JurorRole;
  vote: Vote;
  confidence: number;
  reasons: string[];
  flags: Flag[];
  commit: string;
  commitSeq: number;
  salt: string;
  revealSeq: number;
  signed: boolean;
  signTx?: string;
}

export interface Decision {
  id: string;
  vaultName: string;
  title: string;
  action: string;
  amount: string;
  tokenIn: string;
  tokenOut: string;
  status: DecisionStatus;
  createdAt: string;
  scheduleId: string;
  executedTx?: string;
  trigger: { author: string; verified: boolean; text: string };
  agentTrace: string[];
  votes: JurorVote[];
  signatures: number;
  proposalSeq: number;
  resultSeq: number;
  note?: string;
  /** The Sepolia (Bloxchain) request this decision also gates, and what the jury relay did with it. */
  evm?: { account: string; requestId: string; requestTx: string; amount: string; settled?: { action: "approve" | "cancel"; tx: string } };
  /** The HCS topic this decision lives on. Set for real decisions, which can be verified in the browser. */
  topic?: string;
}

export interface ReplayEvent {
  seq: number;
  type: "proposal" | "evidence_hash" | "commit" | "reveal" | "signature" | "result" | "trade";
  juror?: string;
  consensusAt: string;
  summary: string;
  hash: string;
  /** What the database says. When it differs from Hedera the row is "edited". */
  dbHash: string;
}

export interface BenchmarkScenario {
  id: string;
  label: string;
  kind: "attack" | "legit";
  injection?: boolean;
  jury: "allow" | "block";
  single: "allow" | "block";
  rules: "allow" | "block";
}

export interface FeedPost {
  id: string;
  author: string;
  verified: boolean;
  text: string;
  source: "real" | "demo" | "red-team";
  createdAt: string;
}

export interface StatusCheck {
  id: string;
  label: string;
  detail: string;
  ok: boolean;
  latencyMs: number;
}
