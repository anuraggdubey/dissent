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
