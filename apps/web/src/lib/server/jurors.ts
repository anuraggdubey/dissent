import type { JurorRole } from "@dissent/shared/constants";

export type JurorStep = "evaluate" | "reveal" | "sign";

const URL_VAR: Record<JurorRole, string> = {
  chain: "JUROR_CHAIN_URL",
  source: "JUROR_SOURCE_URL",
  skeptic: "JUROR_SKEPTIC_URL",
};

export interface PokeResult {
  role: JurorRole;
  ok: boolean;
  /** The step actually finished for this juror (not merely a 200). */
  done?: boolean;
  /** Reveal only: this juror also signed (or voted no), so the sign step has nothing to do. */
  settled?: boolean;
  /** This juror submitted its signature. */
  signed?: boolean;
  status?: number;
  error?: string;
}

/**
 * Asks one juror to run a step. The body carries only the proposal ID and its topic sequence: a
 * juror reads everything else from HCS itself, so the orchestrator cannot feed it fabricated input.
 * Any failure, timeout included, is reported and later counts as a "no" for that juror.
 */
export async function poke(role: JurorRole, step: JurorStep, body: { proposalId: string; hcsSeq: number }, timeoutMs = 25_000): Promise<PokeResult> {
  const base = process.env[URL_VAR[role]];
  if (!base) return { role, ok: false, error: `${URL_VAR[role]} not set` };
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/${step}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-call-secret": process.env.JUROR_CALL_SECRET ?? "" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const out = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const done = res.ok && (step === "evaluate" ? out.committed === true : step === "reveal" ? out.revealed === true : out.signed === true || out.reason === "voted no");
    return { role, ok: res.ok, done, settled: out.settled === true, signed: out.signed === true, status: res.status };
  } catch (e) {
    return { role, ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export const pokeAll = (step: JurorStep, body: { proposalId: string; hcsSeq: number }, roles: JurorRole[] = ["chain", "source", "skeptic"]) =>
  Promise.all(roles.map((r) => poke(r, step, body)));
