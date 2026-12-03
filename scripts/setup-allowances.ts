import "./env";
import { AccountAllowanceApproveTransaction, AccountId, ContractId } from "@hashgraph/sdk";
import { requireEnv } from "./env";
import { ecdsaKey, operatorClient, saveEnv } from "./lib/hedera";
import { SAUCERSWAP } from "./lib/saucerswap";

// Step 37: the vault lets the SaucerSwap router spend its DUSD. The owner key signs for the vault.
const client = operatorClient();
const vault = AccountId.fromString(requireEnv("VAULT_ACCOUNT_ID"));
const router = ContractId.fromString(SAUCERSWAP.v1Router);

async function main() {
  const tx = await new AccountAllowanceApproveTransaction()
    .approveTokenAllowance(requireEnv("TOKEN_USDC_ID"), vault, router, 100_000 * 10 ** 6)
    .freezeWith(client)
    .sign(ecdsaKey("OWNER_DEMO_KEY"));
  await (await tx.execute(client)).getReceipt(client);
  saveEnv("SAUCERSWAP_ROUTER_ID", SAUCERSWAP.v1Router);
  saveEnv("SAUCERSWAP_FACTORY_ID", SAUCERSWAP.v1Factory);
  console.log("vault approved the router to spend DUSD");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.close());
