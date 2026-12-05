import { sql } from "drizzle-orm";
import { getAccount, mirrorBase, readText } from "@dissent/shared/chain";
import { getDb } from "@dissent/shared/db";
import type { StatusCheck } from "../types";

const TIMEOUT = 8000;

async function timed(id: string, label: string, fn: () => Promise<string>): Promise<StatusCheck> {
  const t = Date.now();
  try {
    const detail = await Promise.race([fn(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timed out")), TIMEOUT))]);
    return { id, label, detail, ok: true, latencyMs: Date.now() - t };
  } catch (e) {
    return { id, label, detail: e instanceof Error ? e.message.slice(0, 120) : "failed", ok: false, latencyMs: Date.now() - t };
  }
}

const JURORS = [
  ["chain", "JUROR_CHAIN_URL"],
  ["source", "JUROR_SOURCE_URL"],
  ["skeptic", "JUROR_SKEPTIC_URL"],
] as const;

/** Real checks of every dependency. Used by GET /api/status and the status page. */
export async function runStatusChecks(): Promise<StatusCheck[]> {
  const topic = process.env.HCS_TOPIC_ID ?? "";
  const vault = `vault.${process.env.ENS_PARENT_NAME ?? "dissent.eth"}`;
  return Promise.all([
    timed("mirror", "Hedera mirror node", async () => {
      const a = await getAccount(process.env.VAULT_ACCOUNT_ID!);
      return `${mirrorBase().replace("https://", "").replace("/api/v1", "")}, vault ${a.account} readable`;
    }),
    timed("topic", "HCS topic", async () => {
      const r = await fetch(`${mirrorBase()}/topics/${topic}/messages?limit=1&order=desc`, { cache: "no-store" });
      if (!r.ok) throw new Error(`mirror answered ${r.status}`);
      const m = ((await r.json()) as { messages: { sequence_number: number; consensus_timestamp: string }[] }).messages[0];
      if (!m) return `${topic} reachable, no messages yet`;
      const mins = Math.max(0, Math.round((Date.now() - Number(m.consensus_timestamp.split(".")[0]) * 1000) / 60000));
      return `${topic} reachable, last message #${m.sequence_number} ${mins}m ago`;
    }),
    timed("ens", "Sepolia RPC and ENS", async () => `${vault} resolves, limit ${await readText(vault, "dissent.limit")}`),
    timed("db", "Neon database", async () => {
      await getDb().execute(sql`select 1`);
      return "query answered";
    }),
    timed("openai", "OpenAI", async () => {
      const key = process.env.OPENAI_API_KEY;
      if (!key) throw new Error("OPENAI_API_KEY is not set");
      const model = process.env.AGENT_MODEL ?? "gpt-4.1-mini";
      const r = await fetch(`https://api.openai.com/v1/models/${model}`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(TIMEOUT) });
      if (!r.ok) throw new Error(`OpenAI answered ${r.status}`);
      return `key accepted, ${model} available`;
    }),
    ...JURORS.map(([role, env]) =>
      timed(`juror-${role}`, `${role[0]!.toUpperCase()}${role.slice(1)} juror`, async () => {
        const base = process.env[env];
        if (!base) throw new Error(`${env} is not set`);
        type Health = { ok?: boolean; checks?: { model?: string | boolean; error?: string } };
        const ask = async () => {
          const res = await fetch(`${base.replace(/\/$/, "")}/api/health`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT / 2) });
          return { r: res, j: (await res.json().catch(() => ({}))) as Health };
        };
        // A cold serverless start or one dropped upstream read should not paint a healthy juror red, so ask twice.
        let { r, j } = await ask()
          .catch(() => ask())
          .catch(() => {
            throw new Error(`Not reachable at ${base}. Locally, start every service with pnpm dev:all.`);
          });
        if (!r.ok || !j.ok) ({ r, j } = await ask().catch(() => ({ r, j })));
        if (!r.ok || !j.ok) throw new Error(j.checks?.error ?? `health answered ${r.status}`);
        return `key, model ${typeof j.checks?.model === "string" ? j.checks.model : "ready"}, mirror and ENS reachable`;
      }),
    ),
  ]);
}
