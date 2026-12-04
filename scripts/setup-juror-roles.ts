import "./env";
import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@dissent/shared/db";
import { JUROR_ROLES } from "@dissent/shared/constants";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";

// Step 25: one Postgres role per juror. Each role owns nothing and can reach only its own schema, plus read-only
// access to the two app tables a juror's evidence needs (the feed and past decisions). A stolen juror connection
// string therefore cannot read another juror's sealed vote, nor write to the app.
// Passwords are generated here, written to .env.local and never printed.
const db = getDb();
const base = new URL(requireEnv("DATABASE_URL"));
const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;
const exec = (q: string) => db.execute(sql.raw(q));

async function main() {
  for (const r of JUROR_ROLES) {
    const role = `juror_${r}_app`;
    const schema = `juror_${r}`;
    const envName = `JUROR_${r.toUpperCase()}_DATABASE_URL`;
    let password: string | undefined;
    if (!process.env[envName]) password = randomBytes(24).toString("hex");

    await exec(`CREATE SCHEMA IF NOT EXISTS ${ident(schema)}`);
    const exists = ((await exec(`SELECT 1 FROM pg_roles WHERE rolname = '${role}'`)) as unknown as { rows?: unknown[] }).rows?.length ?? ((await exec(`SELECT 1 FROM pg_roles WHERE rolname = '${role}'`)) as unknown as unknown[]).length;
    if (!exists) await exec(`CREATE ROLE ${ident(role)} LOGIN PASSWORD '${password ?? randomBytes(24).toString("hex")}'`);
    else if (password) await exec(`ALTER ROLE ${ident(role)} PASSWORD '${password}'`);

    await exec(`REVOKE ALL ON SCHEMA ${ident(schema)} FROM PUBLIC`);
    await exec(`GRANT USAGE, CREATE ON SCHEMA ${ident(schema)} TO ${ident(role)}`);
    await exec(`GRANT ALL ON ALL TABLES IN SCHEMA ${ident(schema)} TO ${ident(role)}`);
    await exec(`ALTER DEFAULT PRIVILEGES IN SCHEMA ${ident(schema)} GRANT ALL ON TABLES TO ${ident(role)}`);
    // Read-only on the app tables the evidence reads.
    await exec(`GRANT USAGE ON SCHEMA public TO ${ident(role)}`);
    await exec(`GRANT SELECT ON public.feed_posts, public.proposals TO ${ident(role)}`);
    // Never another juror's schema.
    for (const other of JUROR_ROLES.filter((x) => x !== r)) await exec(`REVOKE ALL ON SCHEMA ${ident(`juror_${other}`)} FROM ${ident(role)}`);

    if (password) {
      const u = new URL(base);
      u.username = role;
      u.password = password;
      saveEnv(envName, u.toString());
    }
    console.log(`${role}: own schema ${schema}, read-only on feed_posts and proposals${password ? ", connection string saved to .env.local" : ", existing connection string kept"}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
