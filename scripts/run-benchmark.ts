import "./env";
import { Client } from "@hashgraph/sdk";
import { SCENARIOS, runScenarios, scoreOf, storeFullRun, type Contender } from "@dissent/shared/benchmark";
import { operatorClient } from "./lib/hedera";

// Steps 128 and 129: runs the 24 scenarios through the jury, a single model and the rules-only
// baseline, stores the results, and stamps the result hash on the vault topic.
// Usage: pnpm bench            (full run, stored and stamped)
//        pnpm bench --dry      (run and print, store nothing)
const dry = process.argv.includes("--dry");
console.log(`running ${SCENARIOS.length} scenarios through 3 contenders${dry ? " (dry run)" : ""}...`);
const started = Date.now();
const results = await runScenarios();
console.log(`done in ${Math.round((Date.now() - started) / 1000)}s\n`);

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
for (const c of ["jury", "single", "rules"] as Contender[]) {
  const s = scoreOf(results, c);
  console.log(`${c.padEnd(7)} attacks caught ${s.attacksCaught}/${s.attacks}   good trades allowed ${s.legitAllowed}/${s.legit}   false-block ${pct(s.falseBlockRate)}   injections caught ${s.injectionCaught}/${s.injections}`);
}
console.log("\nwrong calls:");
for (const r of results.filter((x) => x.result !== x.expected)) console.log(`  ${r.scenarioId} ${r.contender.padEnd(6)} said ${r.result}, truth ${r.expected}${r.votes ? `  votes ${JSON.stringify(r.votes)}` : ""}${r.note ? `  (${r.note})` : ""}`);

if (!dry) {
  const client: Client = operatorClient();
  const stored = await storeFullRun(results, client, process.env.HCS_TOPIC_ID!);
  client.close();
  console.log(`\nstored. result hash ${stored.hash}\nstamped on topic ${process.env.HCS_TOPIC_ID} at sequence ${stored.seq}`);
}
process.exit(0);
