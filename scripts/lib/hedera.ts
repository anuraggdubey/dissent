import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AccountId, Client, Hbar, PrivateKey } from "@hashgraph/sdk";
import { requireEnv } from "../env";

const here = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.resolve(here, "../../.env.local");

export function operatorClient(): Client {
  const client = Client.forName(process.env.HEDERA_NETWORK ?? "testnet");
  client.setOperator(
    AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID")),
    PrivateKey.fromStringECDSA(requireEnv("HEDERA_OPERATOR_KEY")),
  );
  client.setDefaultMaxTransactionFee(new Hbar(20));
  return client;
}

export function ecdsaKey(envName: string): PrivateKey {
  return PrivateKey.fromStringECDSA(requireEnv(envName));
}

// Writes KEY=value into .env.local, replacing an existing line. Never prints values.
export function saveEnv(name: string, value: string): void {
  const text = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  process.env[name] = value;
  const line = `${name}=${value}`;
  const re = new RegExp(`^${name}=.*$`, "m");
  fs.writeFileSync(ENV_FILE, re.test(text) ? text.replace(re, line) : `${text.trimEnd()}\n${line}\n`);
}

export function hashscan(kind: "account" | "topic" | "token" | "transaction", id: string): string {
  return `https://hashscan.io/testnet/${kind}/${id}`;
}
