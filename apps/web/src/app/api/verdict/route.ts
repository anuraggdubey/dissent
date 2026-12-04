import { z } from "zod";
import { readVaultRules } from "@dissent/shared/chain";
import { JUROR_ROLES, type JurorRole } from "@dissent/shared/constants";
import { limit } from "@/lib/server/rate-limit";
import { spend } from "@/lib/server/budget";
import { env } from "@/lib/server/hedera";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const body = z.object({
  tokenOut: z.string().regex(/^0\.0\.\d+$/),
  tokenIn: z.string().regex(/^0\.0\.\d+$/).optional(),
  amount: z.string().regex(/^\d+(\.\d+)?$/),
  /** A feed post ID the move is based on. Optional. */
  triggerRef: z.string().uuid().optional(),
});

const URL_VAR: Record<JurorRole, string> = { chain: "JUROR_CHAIN_URL", source: "JUROR_SOURCE_URL", skeptic: "JUROR_SKEPTIC_URL" };

/**
 * A second opinion, free in the demo: asks the three jurors' open review tool about a hypothetical
 * move. Nothing is scheduled, sealed on the topic or signed, and nobody pays. The answer is what the
 * jury would likely decide, not a decision.
 */
export async function POST(req: Request) {
  const limited = limit(req, "verdict", 5, 60_000);
  if (limited) return limited;
  const spent = await spend("verdict");
  if (spent) return spent;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_body", issues: parsed.error.issues }, { status: 400 });

  const rules = await readVaultRules(`vault.${env("ENS_PARENT_NAME")}`);
  const args = { action: "swap", vault: rules.hederaVault, tokenIn: parsed.data.tokenIn ?? env("TOKEN_USDC_ID"), tokenOut: parsed.data.tokenOut, amount: parsed.data.amount, triggerRef: parsed.data.triggerRef };

  const votes = await Promise.all(
    JUROR_ROLES.map(async (role) => {
      try {
        const res = await fetch(`${env(URL_VAR[role]).replace(/\/$/, "")}/api/mcp`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "review_move", arguments: args } }),
          signal: AbortSignal.timeout(40_000),
        });
        const j = (await res.json()) as { result?: { content?: { text: string }[] }; error?: { message: string } };
        if (!j.result?.content?.[0]) throw new Error(j.error?.message ?? "no answer");
        return JSON.parse(j.result.content[0].text) as { juror: JurorRole; vote: "yes" | "no"; confidence: number; reasons: string[]; flags: string[]; model: string };
      } catch (e) {
        // A juror that cannot answer is a no, as in a real decision.
        return { juror: role, vote: "no" as const, confidence: 1, reasons: [`No answer: ${e instanceof Error ? e.message.slice(0, 80) : "failed"}`], flags: [], model: "none" };
      }
    }),
  );
  const yes = votes.filter((v) => v.vote === "yes").length;
  return Response.json({
    verdict: yes >= rules.threshold ? "allow" : "block",
    yes,
    needed: rules.threshold,
    votes,
    note: "A free second opinion. Nothing was scheduled, sealed or signed.",
  });
}
