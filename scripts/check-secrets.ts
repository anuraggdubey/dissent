import "./env";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getTopicMessages, readText } from "@dissent/shared/chain";
import { JUROR_ROLES } from "@dissent/shared/constants";

// Step 144: look for any secret value from .env.local in the repo, its git history, the HCS topic and the ENS records.
// Never prints a value, only which variable leaked and where.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SECRET = /(KEY|SECRET|PASSWORD|TOKEN)$|^(DATABASE_URL|JUROR_DATABASE_URL)$/i;
const PUBLIC = /^(TOKEN_|NEXT_PUBLIC|BLOXCHAIN_TOKEN)/i;
const vars = Object.entries(process.env).filter(([k, v]) => SECRET.test(k) && !PUBLIC.test(k) && v && v.length >= 16 && fs.readFileSync(path.join(root, ".env.local"), "utf8").includes(`${k}=`));
console.log(`checking ${vars.length} secret values against the repo, its history, HCS and ENS (values are never printed)`);

const problems: string[] = [];
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });

for (const [name, value] of vars) {
  const raw = value!.replace(/^0x/, "");
  // tracked files in the working tree
  try {
    git("grep", "-q", "-F", "-e", raw);
    problems.push(`${name}: found in a tracked file`);
  } catch {
    /* git grep exits 1 when nothing matches */
  }
  // every commit ever made
  const hist = git("log", "--all", "--oneline", "-S", raw).trim();
  if (hist) problems.push(`${name}: found in git history (${hist.split("\n").length} commit(s))`);
}

// HCS: every message on the topic
const topic = process.env.HCS_TOPIC_ID!;
const msgs = await getTopicMessages(topic, 1, 100);
const blob = msgs.map((m) => Buffer.from(m.message, "base64").toString("utf8")).join("\n");
for (const [name, value] of vars) if (blob.includes(value!.replace(/^0x/, ""))) problems.push(`${name}: found in an HCS message`);

// ENS: every record we publish on the vault, jurors and trader
const parent = process.env.ENS_PARENT_NAME!;
const names = [`vault.${parent}`, `trader.vault.${parent}`, ...JUROR_ROLES.map((r) => `${r}.jury.${parent}`)];
const keys = ["description", "agent-context", "dissent.limit", "dissent.threshold", "dissent.jurors", "dissent.pettyCap", "dissent.paused", "dissent.hedera-vault", "dissent.hcs-topic", "dissent.pubkey", "dissent.model", "dissent.uaid", "dissent.erc8004", "dissent.status", "dissent.verified-agents", "dissent.hedera-account", "dissent.token-usdc"];
let ensText = "";
for (const n of names) for (const k of keys) ensText += `${await readText(n, k).catch(() => "")}\n`;
for (const [name, value] of vars) if (ensText.includes(value!.replace(/^0x/, ""))) problems.push(`${name}: found in an ENS record`);

// the web app must not hold juror keys
const webEnv = ["apps/web/.env", "apps/web/.env.local", "apps/web/.env.example"].filter((f) => fs.existsSync(path.join(root, f)));
for (const f of webEnv) if (/JUROR_.*KEY\s*=\s*\S/.test(fs.readFileSync(path.join(root, f), "utf8"))) problems.push(`${f}: sets a juror key`);

console.log(`scanned ${msgs.length} HCS messages and ${names.length * keys.length} ENS records`);
if (problems.length) {
  for (const p of problems) console.log("LEAK", p);
  process.exit(1);
}
console.log("clean: no secret value appears in tracked files, git history, HCS messages or ENS records");
