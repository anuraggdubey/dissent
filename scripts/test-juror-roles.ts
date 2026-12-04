import "./env";
import { neon } from "@neondatabase/serverless";
import { JUROR_ROLES } from "@dissent/shared/constants";
import { requireEnv } from "./env";

// Step 25: prove the isolation. Each juror's own connection reads its own votes and the two app tables, and nothing else.
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));
const can = async (url: string, q: string) => neon(url).query(q).then(() => true, () => false);

for (const r of JUROR_ROLES) {
  const url = requireEnv(`JUROR_${r.toUpperCase()}_DATABASE_URL`);
  check(`${r}: reads its own votes`, await can(url, `SELECT count(*) FROM juror_${r}.votes`));
  check(`${r}: reads the feed and past decisions`, (await can(url, "SELECT count(*) FROM public.feed_posts")) && (await can(url, "SELECT count(*) FROM public.proposals")));
  for (const other of JUROR_ROLES.filter((x) => x !== r)) check(`${r}: cannot read ${other}'s votes`, !(await can(url, `SELECT count(*) FROM juror_${other}.votes`)));
  check(`${r}: cannot write to the app's proposals`, !(await can(url, "UPDATE public.proposals SET amount = amount WHERE false")));
  check(`${r}: cannot read the vault table`, !(await can(url, "SELECT count(*) FROM public.vaults")));
  check(`${r}: cannot read the benchmark results`, !(await can(url, "SELECT count(*) FROM public.benchmark_runs")));
}
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
