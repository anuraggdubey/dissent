import { AccountId, Client, Hbar, PrivateKey } from "@hashgraph/sdk";
import type { JurorRole } from "../constants";

export interface JurorConfig {
  role: JurorRole;
  accountId: string;
  key: PrivateKey;
  model: string | undefined;
  fallbackModel: string | undefined;
  /** Postgres schema this juror keeps its own votes in. */
  schema: string;
}

const up = (r: JurorRole) => r.toUpperCase();

/**
 * One deployed juror has JUROR_KEY and JUROR_ACCOUNT_ID. For local development all three live in
 * one .env.local, so the per-role names are the fallback. Empty strings count as unset.
 */
export function jurorConfig(role: JurorRole): JurorConfig {
  const pick = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.length > 0);
  const key = pick("JUROR_KEY", `JUROR_${up(role)}_KEY`);
  const accountId = pick("JUROR_ACCOUNT_ID", `JUROR_${up(role)}_ACCOUNT_ID`);
  if (!key || !accountId) throw new Error(`juror ${role}: key or account is not configured`);
  return {
    role,
    accountId,
    key: PrivateKey.fromStringECDSA(key),
    model: pick(`JUROR_${up(role)}_MODEL`, "JUROR_MODEL"),
    fallbackModel: pick(`JUROR_${up(role)}_FALLBACK_MODEL`, "JUROR_FALLBACK_MODEL"),
    schema: `juror_${role}`,
  };
}

/** A client that pays and signs as the juror itself, so the juror's messages carry its own key. */
export function jurorClient(cfg: JurorConfig): Client {
  const client = Client.forName(process.env.HEDERA_NETWORK ?? "testnet");
  client.setOperator(AccountId.fromString(cfg.accountId), cfg.key);
  client.setDefaultMaxTransactionFee(new Hbar(20));
  return client;
}
