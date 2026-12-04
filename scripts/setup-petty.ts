import "./env";
import { AccountAllowanceApproveTransaction, AccountId, ContractId, Hbar, TokenAssociateTransaction, TransferTransaction } from "@hashgraph/sdk";
import { requireEnv } from "./env";
import { ecdsaKey, hashscan, operatorClient } from "./lib/hedera";
import { SAUCERSWAP } from "./lib/saucerswap";

// Phase 7, step 106: make the petty-cash account able to trade. The agent key controls it.
// It needs the demo tokens associated, some DUSD and HBAR for fees, and a router allowance.
const client = operatorClient();
const operatorId = AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID"));
const petty = AccountId.fromString(requireEnv("PETTY_ACCOUNT_ID"));
const agentKey = ecdsaKey("AGENT_KEY");
const dusd = requireEnv("TOKEN_USDC_ID");
const tokens = [dusd, requireEnv("TOKEN_LEGIT_ID"), requireEnv("TOKEN_SCAM_ID"), requireEnv("TOKEN_FAKE_ID")];

async function main() {
  try {
    const assoc = await (await new TokenAssociateTransaction().setAccountId(petty).setTokenIds(tokens).freezeWith(client).sign(agentKey)).execute(client);
    await assoc.getReceipt(client);
    console.log("petty cash associated with the demo tokens");
  } catch (e) {
    if (!String(e).includes("TOKEN_ALREADY_ASSOCIATED")) throw e;
    console.log("petty cash already associated");
  }

  const fund = await new TransferTransaction()
    .addTokenTransfer(dusd, operatorId, -500 * 10 ** 6)
    .addTokenTransfer(dusd, petty, 500 * 10 ** 6)
    .addHbarTransfer(operatorId, new Hbar(-10))
    .addHbarTransfer(petty, new Hbar(10))
    .execute(client);
  await fund.getReceipt(client);
  console.log(`petty cash funded with 500 DUSD and 10 HBAR: ${hashscan("transaction", fund.transactionId.toString())}`);

  const allow = await (
    await new AccountAllowanceApproveTransaction()
      .approveTokenAllowance(dusd, petty, ContractId.fromString(SAUCERSWAP.v1Router), 10_000 * 10 ** 6)
      .freezeWith(client)
      .sign(agentKey)
  ).execute(client);
  await allow.getReceipt(client);
  console.log("petty cash approved the router to spend up to 10,000 DUSD");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.close());
