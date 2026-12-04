import "./env";
import { syncVaultKey } from "./lib/keysync";

// Step 117: when ENS and the vault key disagree (the drift badge is red), rotate the key to match ENS.
// The owner signs, each juror reviews the update and signs only if it matches ENS.
const r = await syncVaultKey({ retries: 3 });
if (r.refused) {
  console.log("a juror refused:");
  for (const a of r.answers ?? []) console.log(`  ${a.role}: ${a.consent ? "consents" : `refuses: ${a.reasons.join("; ")}`}`);
  process.exit(1);
}
console.log(r.changed ? `vault key rotated to match ENS: https://hashscan.io/testnet/transaction/${r.txId}` : "the vault key already matches ENS");
