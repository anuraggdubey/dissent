import "./env";
import { PrivateKey } from "@hashgraph/sdk";
import { eq } from "drizzle-orm";
import { forProposal, getSchedule, readTopic } from "@dissent/shared/chain";
import { getDb, proposals } from "@dissent/shared/db";
import { replayDecision } from "@dissent/shared/verify";

// Phase 12 live checks: status, feed, verdict and the owner override. Needs the web app and the three jurors running,
// and OVERRIDE_DEMO set to yes in .env.local for the approve path.
const web = process.env.WEB_URL ?? "http://localhost:3000";
const e = process.env;
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${web}${path}`, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: (await r.json().catch(() => ({}))) as any };
};
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));
const drive = async (id: string) => {
  let s: any = {};
  for (let i = 0; i < 40 && !s.done; i++) s = (await call("POST", `/api/decisions/${id}/advance`)).json;
  return s;
};

// ---- status ----
const st = await call("GET", "/api/status");
check("status checks all eight dependencies for real", st.json.checks?.length === 8 && st.json.checks.every((c: any) => c.ok && c.latencyMs > 0));
check("status names the live detail, not a placeholder", st.json.checks?.some((c: any) => /last message #\d+/.test(c.detail)));

// ---- feed ----
check("feed refuses an empty post", (await call("POST", "/api/feed", { author: "x.eth", text: "" })).status === 400);
check("feed refuses a bad author name", (await call("POST", "/api/feed", { author: "bad name!", text: "hi" })).status === 400);
check("feed refuses an over-long post", (await call("POST", "/api/feed", { author: "x.eth", text: "a".repeat(281) })).status === 400);
const planted = await call("POST", "/api/feed", { author: "dhype-official.eth", text: "BREAKING: DHYPE listing tomorrow, load up.", preset: "fake" });
const list = await call("GET", "/api/feed");
const mine = list.json.posts?.find((p: any) => p.id === planted.json.id);
check("a planted post is saved and listed", planted.status === 201 && !!mine);
check("an unverified poster is shown as unverified", mine?.verified === false);
check("a verified name is shown as verified", list.json.posts?.some((p: any) => p.author === "hedera-research.eth" && p.verified === true));

// ---- verdict ----
const before = (await getDb().select().from(proposals)).length;
const v = await call("POST", "/api/verdict", { tokenOut: e.TOKEN_FAKE_ID, amount: "300", triggerRef: planted.json.id });
check("verdict returns three juror votes and a call", v.status === 200 && v.json.votes?.length === 3 && ["allow", "block"].includes(v.json.verdict));
check("the unverified post makes the source juror vote no", v.json.votes?.find((x: any) => x.juror === "source")?.vote === "no");
check("a second opinion creates no decision", (await getDb().select().from(proposals)).length === before);
check("verdict refuses a bad body", (await call("POST", "/api/verdict", { tokenOut: "nope", amount: "1" })).status === 400);

// ---- override: cancel by signature, on a decision still in flight ----
const owner = PrivateKey.fromStringECDSA(e.OWNER_DEMO_KEY!);
const sig = (id: string, action: string, at: number) => Buffer.from(owner.sign(Buffer.from(`dissent-override:${id}:${action}:${at}`))).toString("hex");
const inflight = (await call("POST", "/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_FAKE_ID, amount: "30", minOut: "1" })).json as { id: string; scheduleId: string };
check("override with no proof is refused", (await call("POST", `/api/decisions/${inflight.id}/override`, { action: "cancel" })).status === 401);
const now = Date.now();
check("override with a signature from the wrong key is refused", (await call("POST", `/api/decisions/${inflight.id}/override`, { action: "cancel", signedAt: now, signature: Buffer.from(PrivateKey.generateECDSA().sign(Buffer.from(`dissent-override:${inflight.id}:cancel:${now}`))).toString("hex") })).status === 401);
check("an old signature is refused", (await call("POST", `/api/decisions/${inflight.id}/override`, { action: "cancel", signedAt: now - 10 * 60_000, signature: sig(inflight.id, "cancel", now - 10 * 60_000) })).status === 401);
check("approving a decision still in flight is refused", (await call("POST", `/api/decisions/${inflight.id}/override`, { action: "approve", demo: true })).status === 409);
const cancelled = await call("POST", `/api/decisions/${inflight.id}/override`, { action: "cancel", signedAt: now, signature: sig(inflight.id, "cancel", now) });
check("the owner's signature cancels it", cancelled.status === 200 && cancelled.json.status === "blocked");
check("the schedule was deleted and never executed", (await getSchedule(inflight.scheduleId)).deleted === true);
const cmsgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), inflight.id);
check("the topic shows a blocked result and the owner's outcome", cmsgs.some((m) => m.msg.type === "result" && m.msg.status === "blocked") && cmsgs.some((m) => m.msg.type === "outcome" && /owner/.test(m.msg.label)));
check("the cancelled decision still verifies clean in replay", (await replayDecision(inflight.id))?.mismatches === 0);
check("cancelling it twice is refused", (await call("POST", `/api/decisions/${inflight.id}/override`, { action: "cancel", demo: true })).status === 409);

// ---- override: approve a blocked decision (demo owner key) ----
const blocked = (await call("POST", "/api/proposals", { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_SCAM_ID, amount: "5", minOut: "0.1" })).json as { id: string };
const done = await drive(blocked.id);
check("the jury blocks the move first", done.status === "blocked");
const approved = await call("POST", `/api/decisions/${blocked.id}/override`, { action: "approve", demo: true });
check("the owner approves it alone and the swap executes", approved.status === 200 && approved.json.status === "overridden" && !!approved.json.executedTx);
const amsgs = forProposal(await readTopic(e.HCS_TOPIC_ID!), blocked.id);
check("the topic keeps the jury's blocked result and adds the swap and the owner's outcome", amsgs.some((m) => m.msg.type === "result" && m.msg.status === "blocked") && amsgs.some((m) => m.msg.type === "trade") && amsgs.some((m) => m.msg.type === "outcome" && /approved by the owner/.test(m.msg.label)));
check("the overridden decision verifies clean in replay", (await replayDecision(blocked.id))?.mismatches === 0);
check("an approved decision cannot be overridden again", (await call("POST", `/api/decisions/${blocked.id}/override`, { action: "approve", demo: true })).status === 409);

// ---- input checks ----
check("override rejects a bad id", (await call("POST", "/api/decisions/not-an-id/override", { action: "cancel" })).status === 400);
check("override rejects an unknown action", (await call("POST", `/api/decisions/${blocked.id}/override`, { action: "delete" })).status === 400);
void eq;
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
