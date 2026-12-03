import { neon } from "@neondatabase/serverless";
import type { Flag, Vote } from "../constants";

export interface VoteRow {
  proposal_id: string;
  bundle_json: unknown;
  bundle_hash: string | null;
  commit_hash: string | null;
  commit_seq: number | null;
  vote: Vote | null;
  confidence: number | null;
  reasons_json: string[] | null;
  flags: Flag[] | null;
  salt: string | null;
  reveal_seq: number | null;
  sign_tx_id: string | null;
  timed_out: boolean;
  error: string | null;
}

const url = () => {
  const u = process.env.JUROR_DATABASE_URL || process.env.DATABASE_URL;
  if (!u) throw new Error("JUROR_DATABASE_URL or DATABASE_URL is not set");
  return u;
};

const ready = new Set<string>();

/** Each juror keeps its own votes in its own schema. Created on first use, safe to repeat. */
async function table(schema: string) {
  if (!/^juror_[a-z]+$/.test(schema)) throw new Error("bad schema name");
  const sql = neon(url());
  if (!ready.has(schema)) {
    await sql.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
    await sql.query(`CREATE TABLE IF NOT EXISTS ${schema}.votes (
      proposal_id text PRIMARY KEY, bundle_json jsonb, bundle_hash text, commit_hash text, commit_seq bigint,
      vote text, confidence double precision, reasons_json jsonb, flags jsonb, salt text, reveal_seq bigint,
      sign_tx_id text, timed_out boolean NOT NULL DEFAULT false, error text, created_at timestamptz NOT NULL DEFAULT now())`);
    ready.add(schema);
  }
  return { sql, t: `${schema}.votes` };
}

const norm = (r: Record<string, unknown>): VoteRow => ({
  ...(r as unknown as VoteRow),
  commit_seq: r.commit_seq === null ? null : Number(r.commit_seq),
  reveal_seq: r.reveal_seq === null ? null : Number(r.reveal_seq),
});

export async function getVote(schema: string, proposalId: string): Promise<VoteRow | null> {
  const { sql, t } = await table(schema);
  const rows = await sql.query(`SELECT * FROM ${t} WHERE proposal_id = $1`, [proposalId]);
  return rows[0] ? norm(rows[0]) : null;
}

/** Insert once. A second evaluate for the same proposal never overwrites the sealed vote. */
export async function insertVote(schema: string, v: Pick<VoteRow, "proposal_id" | "bundle_json" | "bundle_hash" | "commit_hash" | "vote" | "confidence" | "reasons_json" | "flags" | "salt" | "timed_out" | "error">) {
  const { sql, t } = await table(schema);
  await sql.query(
    `INSERT INTO ${t} (proposal_id, bundle_json, bundle_hash, commit_hash, vote, confidence, reasons_json, flags, salt, timed_out, error)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (proposal_id) DO NOTHING`,
    [v.proposal_id, JSON.stringify(v.bundle_json), v.bundle_hash, v.commit_hash, v.vote, v.confidence, JSON.stringify(v.reasons_json), JSON.stringify(v.flags), v.salt, v.timed_out, v.error],
  );
}

export async function setCommitSeq(schema: string, id: string, seq: number) {
  const { sql, t } = await table(schema);
  await sql.query(`UPDATE ${t} SET commit_seq = $2 WHERE proposal_id = $1 AND commit_seq IS NULL`, [id, seq]);
}
export async function setRevealSeq(schema: string, id: string, seq: number) {
  const { sql, t } = await table(schema);
  await sql.query(`UPDATE ${t} SET reveal_seq = $2 WHERE proposal_id = $1 AND reveal_seq IS NULL`, [id, seq]);
}
export async function setSignTx(schema: string, id: string, tx: string) {
  const { sql, t } = await table(schema);
  await sql.query(`UPDATE ${t} SET sign_tx_id = $2 WHERE proposal_id = $1 AND sign_tx_id IS NULL`, [id, tx]);
}
