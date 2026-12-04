import "./env";
import { desc } from "drizzle-orm";
import { getDb, proposals } from "@dissent/shared/db";
import { replayDecision } from "@dissent/shared/verify";

// Usage: pnpm verify [decision-id]   (no id: the latest decision)
// Reads the decision's messages from the Hedera mirror node, rebuilds each from the database, and
// prints every line. Exit code 1 when any line differs. Needs no running app, only the database.
const arg = process.argv[2];
const id = arg ?? (await getDb().select().from(proposals).orderBy(desc(proposals.createdAt)).limit(1))[0]?.id;
if (!id) {
  console.log("no decisions yet");
  process.exit(1);
}
const report = await replayDecision(id);
if (!report) {
  console.log(`no decision ${id}`);
  process.exit(1);
}
console.log(`decision ${id} on topic ${report.topic}`);
for (const l of report.lines) console.log(`${l.match ? "OK  " : "EDIT"} #${l.seq} ${l.type.padEnd(13)} ${(l.juror ?? "").padEnd(8)} ${l.summary}`);
for (const u of report.unbacked) console.log(`EDIT ${u}`);
console.log(report.mismatches === 0 ? `\nEvery line matches Hedera (${report.lines.length} messages).` : `\n${report.mismatches} mismatch(es): the database differs from Hedera.`);
process.exit(report.mismatches === 0 ? 0 : 1);
