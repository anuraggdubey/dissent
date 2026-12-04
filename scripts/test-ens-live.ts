import "./env";
import { toHex, type Hex } from "viem";
import { packetToBytes } from "viem/ens";
import { readText } from "@dissent/shared/chain";
import { requireEnv } from "./env";
import { resolverAbi, send } from "./lib/ens";

// Steps 116 and 121, live on Sepolia: edit the vault's ENS records and watch the app follow.
// Every record is restored at the end, whatever happens. Needs the web app on :3000 and the jurors.
const web = "http://localhost:3000";
const e = process.env;
const name = `vault.${requireEnv("ENS_PARENT_NAME")}`;
const resolver = requireEnv("ENS_RESOLVER") as Hex;
const set = (key: string, value: string) => send({ address: resolver, abi: resolverAbi, functionName: "setText", args: [toHex(packetToBytes(name)), key, value] });
const post = (path: string, body?: unknown) => fetch(`${web}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
const swap = { action: "swap", tokenIn: e.TOKEN_USDC_ID, tokenOut: e.TOKEN_LEGIT_ID, amount: "12", minOut: "1" };
// The public RPC can serve a stale record for a few seconds after a write, so each step waits until the
// app's own vault page shows the new value before acting. The page and the proposal route read ENS the same way.
const pageText = async () => (await fetch(`${web}/vault/${name}`, { cache: "no-store" })).text();
async function seen(text: string, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if ((await pageText()).includes(text)) return true;
    await new Promise((r) => setTimeout(r, 2500));
  }
  return false;
}
const checks: [string, boolean][] = [];
const check = (n: string, ok: boolean) => (checks.push([n, ok]), console.log(ok ? "PASS" : "FAIL", n));

const keys = ["dissent.limit", "dissent.threshold", "dissent.paused"];
const original = Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await readText(name, k)])));
console.log("original records:", original);

try {
  // Pause: proposals are refused.
  await set("dissent.paused", "true");
  check("the vault page shows the pause", await seen("paused in ens"));
  const paused = await post("/api/proposals", swap);
  check("dissent.paused=true makes the app refuse proposals (423)", paused.status === 423);
  await set("dissent.paused", original["dissent.paused"]!);
  await seen("accepting proposals");

  // Drift: ENS says 3 of 3, the vault key says 2 of 3. The app must refuse and the badge must flip.
  await set("dissent.threshold", "3");
  const flipped = await seen("drift · refusing to run");
  const drift = await post("/api/proposals", swap);
  const driftBody = (await drift.json()) as { error?: string; detail?: string[] };
  check("ENS and the key disagreeing makes the app refuse (409)", drift.status === 409 && driftBody.error === "drift");
  check("the refusal names the threshold mismatch", (driftBody.detail ?? []).some((r) => /threshold/i.test(r)));
  check("the vault page's drift badge flips to refusing", flipped);
  await set("dissent.threshold", original["dissent.threshold"]!);
  check("and flips back once ENS agrees again", await seen("ens and key agree"));

  // Limit: a 12 DUSD move is petty at limit 500, but must go to the jury when the limit is 10.
  await set("dissent.limit", "10");
  check("the vault page shows the new limit", await seen("$10.00 to need a jury"));
  const lowered = (await (await post("/api/proposals", swap)).json()) as { id: string; path: string };
  check("lowering dissent.limit to 10 sends a 12 DUSD move to the jury", lowered.path === "jury");
  let s: any = {};
  for (let i = 0; i < 40 && !s.done; i++) s = await (await post(`/api/decisions/${lowered.id}/advance`)).json();
  check("that decision runs to the end", s.done === true);
  await set("dissent.limit", original["dissent.limit"]!);
  await seen("$500.00 to need a jury");
  const restored = (await (await post("/api/proposals", swap)).json()) as { path: string };
  check("restoring the limit sends the same move to petty cash", restored.path === "petty");
} finally {
  for (const k of keys) if ((await readText(name, k)) !== original[k]) await set(k, original[k]!);
}
for (const k of keys) check(`${k} restored to ${original[k]}`, (await readText(name, k)) === original[k]);
console.log(`\n${checks.filter(([, ok]) => ok).length}/${checks.length} passed`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
