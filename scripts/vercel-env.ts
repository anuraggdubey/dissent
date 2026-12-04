import "./env";
import { spawnSync } from "node:child_process";

// Pushes the right environment variables from .env.local to each Vercel project (production). Values go over stdin to
// `vercel env add`, never onto a command line, into a file or into the output. Secrets are stored as sensitive
// (write-only) variables. Each juror project gets only its own key; the web project gets no juror key and no owner key.
// Usage: pnpm --filter @dissent/scripts vercel:env [--only web|chain|source|skeptic] [--urls <web-url>]
const e = process.env;
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;

const SENSITIVE = /(KEY|SECRET|PASSWORD|DATABASE_URL)$/;
type Vars = Record<string, string | undefined>;

const shared = (names: string[]): Vars => Object.fromEntries(names.map((n) => [n, e[n]]));

const common = ["HEDERA_NETWORK", "SEPOLIA_RPC_URL", "ENS_PARENT_NAME", "ENS_RESOLVER", "HCS_TOPIC_ID", "SAUCERSWAP_ROUTER_ID", "SAUCERSWAP_FACTORY_ID", "TOKEN_USDC_ID", "OPENAI_API_KEY", "JUROR_CALL_SECRET"];

const WEB: Vars = {
  ...shared([
    ...common, "DATABASE_URL", "HEDERA_OPERATOR_ID", "HEDERA_OPERATOR_KEY", "AGENT_ACCOUNT_ID", "AGENT_KEY", "VAULT_ACCOUNT_ID", "PETTY_ACCOUNT_ID",
    "TOKEN_LEGIT_ID", "TOKEN_SCAM_ID", "TOKEN_FAKE_ID", "ENS_APP_KEY", "ENS_GATEWAY_SIGNER_KEY", "AGENT_MODEL",
    "BLOXCHAIN_AGENT_KEY", "BLOXCHAIN_APPROVER_KEY", "BLOXCHAIN_BROADCASTER_KEY", "BLOXCHAIN_ACCOUNT", "BLOXCHAIN_TOKEN", "BLOXCHAIN_RECIPIENT", "BLOXCHAIN_DEMO_AMOUNT",
  ]),
  // Deployed juror URLs. They default to each project's production alias.
  JUROR_CHAIN_URL: e.PUBLIC_JUROR_CHAIN_URL ?? "https://dissent-juror-chain.vercel.app",
  JUROR_SOURCE_URL: e.PUBLIC_JUROR_SOURCE_URL ?? "https://dissent-juror-source.vercel.app",
  JUROR_SKEPTIC_URL: e.PUBLIC_JUROR_SKEPTIC_URL ?? "https://dissent-juror-skeptic.vercel.app",
  NEXT_PUBLIC_SITE_URL: e.PUBLIC_SITE_URL ?? "https://dissent-web.vercel.app",
};

const juror = (role: "chain" | "source" | "skeptic"): Vars => {
  const R = role.toUpperCase();
  return {
    ...shared(common),
    JUROR_ACCOUNT_ID: e[`JUROR_${R}_ACCOUNT_ID`],
    JUROR_KEY: e[`JUROR_${R}_KEY`],
    [`JUROR_${R}_DATABASE_URL`]: e[`JUROR_${R}_DATABASE_URL`],
    [`JUROR_${R}_MODEL`]: e[`JUROR_${R}_MODEL`],
    [`JUROR_${R}_FALLBACK_MODEL`]: e[`JUROR_${R}_FALLBACK_MODEL`],
  };
};

const PROJECTS: Record<string, { project: string; vars: Vars }> = {
  web: { project: "dissent-web", vars: WEB },
  chain: { project: "dissent-juror-chain", vars: juror("chain") },
  source: { project: "dissent-juror-source", vars: juror("source") },
  skeptic: { project: "dissent-juror-skeptic", vars: juror("skeptic") },
};

// What must never reach a deployment.
const FORBIDDEN = /^(OWNER_DEMO_KEY|OVERRIDE_DEMO|DEPLOYER_KEY|BLOXCHAIN_RECOVERY_KEY|JUROR_STUB_MODEL)$/;

for (const [id, { project, vars }] of Object.entries(PROJECTS)) {
  if (only && only !== id) continue;
  const missing: string[] = [];
  let count = 0;
  for (const [name, value] of Object.entries(vars)) {
    if (FORBIDDEN.test(name)) throw new Error(`refusing to deploy ${name}`);
    if (id === "web" && /^JUROR_(CHAIN|SOURCE|SKEPTIC)_(KEY|ACCOUNT_ID)$|^JUROR_KEY$/.test(name)) throw new Error("the web project must not hold a juror key");
    if (!value) {
      missing.push(name);
      continue;
    }
    const args = ["env", "add", name, "-e", "production", "-p", project, "--force", "-y", SENSITIVE.test(name) ? "--sensitive" : "--no-sensitive"];
    const r = spawnSync("vercel", args, { input: value, encoding: "utf8", shell: process.platform === "win32" });
    if (r.status !== 0) throw new Error(`could not set ${name} on ${project}: ${(r.stderr || r.stdout).slice(0, 200)}`);
    count++;
  }
  console.log(`${project}: ${count} variables set${missing.length ? `; not set here (empty locally): ${missing.join(", ")}` : ""}`);
}
