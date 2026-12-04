import "./env";
import { desc, eq, sql as q } from "drizzle-orm";
import { getDb, proposals } from "@dissent/shared/db";
import { replayDecision } from "@dissent/shared/verify";

// Step 126: edit a vote row in Neon and confirm the replay marks exactly that line as edited.
// The row is restored afterwards, whatever happens.
const db = getDb();
const [target] = await db.select().from(proposals).where(eq(proposals.status, "allowed")).orderBy(desc(proposals.createdAt)).limit(1);
if (!target) throw new Error("no allowed decision to test with");
const run = async (query: ReturnType<typeof q>) => (await db.execute(query)) as unknown as { rows?: Record<string, unknown>[] } & Record<string, unknown>[];
const get = async () => {
  const r = await run(q`SELECT vote, reasons_json FROM juror_skeptic.votes WHERE proposal_id = ${target.id}`);
  return ((r as { rows?: unknown[] }).rows ?? r)[0] as { vote: string; reasons_json: string[] };
};
const setVote = (v: string) => run(q`UPDATE juror_skeptic.votes SET vote = ${v} WHERE proposal_id = ${target.id}`);
const setReasons = (r: string[]) => run(q`UPDATE juror_skeptic.votes SET reasons_json = ${JSON.stringify(r)}::jsonb WHERE proposal_id = ${target.id}`);
const original = await get();
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

try {
  const clean = await replayDecision(target.id);
  check("untouched decision verifies clean", !!clean && clean.mismatches === 0 && clean.lines.length > 0);

  await setVote(original.vote === "yes" ? "no" : "yes");
  const edited = await replayDecision(target.id);
  const bad = edited!.lines.filter((l) => !l.match);
  check("editing the vote turns exactly the skeptic's reveal red", bad.length === 1 && bad[0]!.type === "reveal" && bad[0]!.juror === "skeptic");
  check("the other lines stay green", edited!.lines.filter((l) => l.match).length === edited!.lines.length - 1);
  await setVote(original.vote);

  await setReasons(["edited reason"]);
  const reasons = await replayDecision(target.id);
  check("editing the reasons is caught too", reasons!.lines.some((l) => !l.match && l.type === "reveal"));
  await setReasons(original.reasons_json);

  await db.update(proposals).set({ status: "blocked" }).where(eq(proposals.id, target.id));
  const flipped = await replayDecision(target.id);
  check("flipping the stored result is caught", flipped!.lines.some((l) => !l.match && l.type === "result"));
  await db.update(proposals).set({ status: "allowed" }).where(eq(proposals.id, target.id));
} finally {
  await setVote(original.vote);
  await setReasons(original.reasons_json);
  await db.update(proposals).set({ status: "allowed" }).where(eq(proposals.id, target.id));
}
const after = await replayDecision(target.id);
check("everything restored and clean again", after!.mismatches === 0);
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
