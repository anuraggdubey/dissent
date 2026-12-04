import { AccountId, Client, Hbar, PrivateKey } from "@hashgraph/sdk";

let cached: { client: Client; key: PrivateKey } | null = null;

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

/** The operator pays fees and creates schedules. It holds no juror key and cannot move vault funds. */
export function operator() {
  if (cached) return cached;
  const client = Client.forName(process.env.HEDERA_NETWORK ?? "testnet");
  const key = PrivateKey.fromStringECDSA(need("HEDERA_OPERATOR_KEY"));
  client.setOperator(AccountId.fromString(need("HEDERA_OPERATOR_ID")), key);
  client.setDefaultMaxTransactionFee(new Hbar(20));
  cached = { client, key };
  return cached;
}

export const env = (name: string) => need(name);

let pettyCached: { client: Client; key: PrivateKey } | null = null;

/**
 * The agent's own petty-cash account, signing with the agent key. It pays and spends as itself, so a
 * petty move can never touch the vault, and its balance is the most the agent can lose without a jury.
 */
export function pettyOperator() {
  if (pettyCached) return pettyCached;
  const client = Client.forName(process.env.HEDERA_NETWORK ?? "testnet");
  const key = PrivateKey.fromStringECDSA(need("AGENT_KEY"));
  client.setOperator(AccountId.fromString(need("PETTY_ACCOUNT_ID")), key);
  client.setDefaultMaxTransactionFee(new Hbar(5));
  pettyCached = { client, key };
  return pettyCached;
}
