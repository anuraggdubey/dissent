import "./env";
import { checkDrift, getAccount, readJuror, readVaultRules } from "@dissent/shared/chain";

// Live smoke test of the Phase 5 readers against testnet + Sepolia.
const name = `vault.${process.env.ENS_PARENT_NAME}`;
const rules = await readVaultRules(name);
console.log("rules", rules);
const jurors = await Promise.all(rules.jurors.map(readJuror));
console.log("jurors", jurors.map((j) => `${j.name} ${j.pubkey.slice(0, 10)}…`));
const acct = await getAccount(rules.hederaVault);
console.log("vault key shape", JSON.stringify(acct.key).slice(0, 220));
console.log("drift", await checkDrift(rules, jurors));
