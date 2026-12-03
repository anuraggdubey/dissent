import "./env";
import { eq } from "drizzle-orm";
import { forProposal, readTopic } from "@dissent/shared/chain";
import { getDb, proposals } from "@dissent/shared/db";

// Step 80: simulate a crash after the result was posted but before the database moved on, then
// call advance again and confirm it resumes without posting a second result.
const id = process.argv[2]!;
const db = getDb();
const topic = process.env.HCS_TOPIC_ID!;
const count = async () => forProposal(await readTopic(topic), id).filter((m) => m.msg.type === "result").length;

const before = await count();
await db.update(proposals).set({ status: "pending", step: 4, resultSeq: null }).where(eq(proposals.id, id));
const res = await fetch(`http://localhost:3000/api/decisions/${id}/advance`, { method: "POST" }).then((r) => r.json());
await new Promise((r) => setTimeout(r, 4000));
const after = await count();
const ok = before === 1 && after === 1 && res.status === "blocked" && res.resultSeq !== null;
console.log(ok ? "PASS" : "FAIL", { resultsBefore: before, resultsAfter: after, status: res.status, resultSeq: res.resultSeq });
process.exit(ok ? 0 : 1);
