import { timingSafeEqual } from "node:crypto";
import type { JurorRole } from "../constants";
import { getAccount, readVaultRules } from "../chain";
import { jurorConfig } from "./config";
import { reviewKeyUpdate } from "./consent";
import { evaluate, reveal, review, sign, stepBody } from "./steps";

const STEPS = { evaluate, reveal, sign } as const;
export type StepName = keyof typeof STEPS;

const hits = new Map<string, { n: number; reset: number }>();
function limited(req: Request, bucket: string, max: number, windowMs: number): Response | null {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return null;
  }
  return ++cur.n > max ? Response.json({ error: "rate_limited" }, { status: 429 }) : null;
}

/** Only our orchestrator may drive a juror's steps. If no secret is configured, fail closed. */
function authorised(req: Request): Response | null {
  const secret = process.env.JUROR_CALL_SECRET;
  if (!secret) return Response.json({ error: "misconfigured", message: "JUROR_CALL_SECRET is not set" }, { status: 500 });
  const got = Buffer.from(req.headers.get("x-call-secret") ?? "");
  const want = Buffer.from(secret);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return Response.json({ error: "unauthorised" }, { status: 401 });
  return null;
}

export function stepRoute(role: JurorRole, step: StepName) {
  return async function POST(req: Request) {
    const denied = authorised(req);
    if (denied) return denied;
    const parsed = stepBody.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });
    try {
      return Response.json(await STEPS[step](role, parsed.data));
    } catch (e) {
      // A failed step is reported, not hidden: the orchestrator treats it as a "no" for this juror.
      console.error(`juror ${role} ${step} failed`, e);
      return Response.json({ error: "step_failed", message: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  };
}

export function healthRoute(role: JurorRole) {
  return async function GET() {
    const checks: Record<string, boolean | string> = {};
    try {
      const cfg = jurorConfig(role);
      checks.key = true;
      checks.account = cfg.accountId;
      checks.model = cfg.model ?? false;
      checks.modelKey = !!process.env.OPENAI_API_KEY;
      // Public mirror and RPC endpoints drop a request now and then, so give each read a second chance before reporting red.
      const twice = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
        for (let i = 0; i < 2; i++) {
          const v = await fn().catch(() => null);
          if (v) return v;
          await new Promise((r) => setTimeout(r, 400));
        }
        return null;
      };
      checks.mirror = !!(await twice(() => getAccount(cfg.accountId)));
      checks.ens = !!(await twice(() => readVaultRules(`vault.${process.env.ENS_PARENT_NAME}`)));
    } catch (e) {
      checks.key = false;
      checks.error = e instanceof Error ? e.message : String(e);
    }
    const ok = checks.key === true && checks.mirror === true && checks.ens === true;
    return Response.json({ ok, role, stub: process.env.NODE_ENV !== "production" && !!process.env.JUROR_STUB_MODEL, checks }, { status: ok ? 200 : 503 });
  };
}

/** Co-signs a key rotation only if the new key is exactly what ENS describes. See reviewKeyUpdate. */
export function consentRoute(role: JurorRole) {
  return async function POST(req: Request) {
    const denied = authorised(req);
    if (denied) return denied;
    const body = (await req.json().catch(() => null)) as { frozenTx?: string } | null;
    if (!body?.frozenTx || typeof body.frozenTx !== "string") return Response.json({ error: "invalid_body" }, { status: 400 });
    try {
      return Response.json(await reviewKeyUpdate(role, body.frozenTx));
    } catch (e) {
      return Response.json({ role, consent: false, reasons: [e instanceof Error ? e.message.slice(0, 160) : "could not review"] });
    }
  };
}

const TOOL = {
  name: "review_move",
  description: "Ask this juror to review a proposed vault move. Nothing is signed, stored or posted.",
  inputSchema: {
    type: "object",
    required: ["action", "vault", "tokenIn", "amount"],
    properties: {
      action: { type: "string", enum: ["swap", "transfer"] },
      vault: { type: "string" },
      tokenIn: { type: "string" },
      tokenOut: { type: "string" },
      amount: { type: "string" },
      recipient: { type: "string" },
      structuredClaim: { type: "object" },
    },
  },
};

/** A small JSON-RPC MCP endpoint: initialize, tools/list, tools/call. Open, but rate limited. */
export function mcpRoute(role: JurorRole) {
  return async function POST(req: Request) {
    const rl = limited(req, `mcp-${role}`, 20, 60_000);
    if (rl) return rl;
    const msg = (await req.json().catch(() => null)) as { id?: number | string; method?: string; params?: { name?: string; arguments?: unknown } } | null;
    if (!msg?.method) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } }, { status: 400 });
    const reply = (result: unknown) => Response.json({ jsonrpc: "2.0", id: msg.id ?? null, result });
    const fail = (code: number, message: string) => Response.json({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });

    if (msg.method === "initialize") return reply({ protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: `dissent-juror-${role}`, version: "0.1.0" } });
    if (msg.method === "notifications/initialized") return new Response(null, { status: 202 });
    if (msg.method === "tools/list") return reply({ tools: [TOOL] });
    if (msg.method === "tools/call") {
      if (msg.params?.name !== TOOL.name) return fail(-32602, "Unknown tool");
      try {
        const out = await review(role, { structuredClaim: {}, ...(msg.params.arguments as object) });
        return reply({ content: [{ type: "text", text: JSON.stringify(out) }] });
      } catch (e) {
        return reply({ isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : String(e) }] });
      }
    }
    return fail(-32601, "Method not found");
  };
}
