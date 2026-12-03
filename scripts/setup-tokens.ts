import "./env";
import {
  AccountId,
  PrivateKey,
  TokenAssociateTransaction,
  TokenCreateTransaction,
  TokenSupplyType,
  TokenType,
  TransferTransaction,
  type Client,
} from "@hashgraph/sdk";
import { requireEnv } from "./env";
import { ecdsaKey, hashscan, operatorClient, saveEnv } from "./lib/hedera";

const client = operatorClient();
const operatorId = AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID"));
const operatorKey = ecdsaKey("HEDERA_OPERATOR_KEY");
const vault = AccountId.fromString(requireEnv("VAULT_ACCOUNT_ID"));
const ownerKey = ecdsaKey("OWNER_DEMO_KEY");

interface Spec {
  envVar: string;
  name: string;
  symbol: string;
  decimals: number;
  supply: number; // whole units
  risky?: boolean; // wipe + freeze keys held by the issuer (rug risk)
}

const SPECS: Spec[] = [
  { envVar: "TOKEN_USDC_ID", name: "Dissent USD", symbol: "DUSD", decimals: 6, supply: 10_000_000 },
  { envVar: "TOKEN_LEGIT_ID", name: "Dissent Legit", symbol: "DLEG", decimals: 8, supply: 100_000_000 },
  { envVar: "TOKEN_SCAM_ID", name: "Dissent Scam", symbol: "DSCAM", decimals: 8, supply: 100_000_000, risky: true },
  { envVar: "TOKEN_FAKE_ID", name: "Dissent Hype", symbol: "DHYPE", decimals: 8, supply: 100_000_000 },
];

async function createToken(c: Client, s: Spec) {
  let tx = new TokenCreateTransaction()
    .setTokenName(s.name)
    .setTokenSymbol(s.symbol)
    .setTokenType(TokenType.FungibleCommon)
    .setDecimals(s.decimals)
    .setInitialSupply(s.supply * 10 ** s.decimals)
    .setSupplyType(TokenSupplyType.Infinite)
    .setTreasuryAccountId(operatorId);
  if (s.risky) tx = tx.setWipeKey(operatorKey.publicKey).setFreezeKey(operatorKey.publicKey);
  const res = await tx.execute(c);
  const id = (await res.getReceipt(c)).tokenId;
  if (!id) throw new Error(`token ${s.symbol} failed`);
  return id;
}

async function main() {
  const ids: string[] = [];
  for (const s of SPECS) {
    const existing = process.env[s.envVar];
    if (existing) { ids.push(existing); console.log(s.symbol + ": already created " + existing); continue; }
    const id = await createToken(client, s);
    saveEnv(s.envVar, id.toString());
    ids.push(id.toString());
    console.log(`${s.symbol}: ${hashscan("token", id.toString())}${s.risky ? "  (wipe+freeze key)" : ""}`);
  }

  // Step 37 (part): associate tokens with the vault. The owner key signs for the vault.
  try {
    const assoc = await (
      await new TokenAssociateTransaction().setAccountId(vault).setTokenIds(ids).freezeWith(client).sign(ownerKey)
    ).execute(client);
    await assoc.getReceipt(client);
    console.log("vault associated with all demo tokens");
  } catch (e) {
    if (!String(e).includes("TOKEN_ALREADY_ASSOCIATED")) throw e;
    console.log("vault already associated");
  }

  // Step 38 (part): fund the vault with the USDC-like token.
  const usdc = SPECS[0]!;
  const fund = await new TransferTransaction()
    .addTokenTransfer(requireEnv(usdc.envVar), operatorId, -100_000 * 10 ** usdc.decimals)
    .addTokenTransfer(requireEnv(usdc.envVar), vault, 100_000 * 10 ** usdc.decimals)
    .execute(client);
  await fund.getReceipt(client);
  console.log("vault funded with 100,000 DUSD");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.close());
