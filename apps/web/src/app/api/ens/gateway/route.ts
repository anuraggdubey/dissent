import type { Hex } from "viem";
import { answerLookup } from "@dissent/shared/chain";
import { jurorRecord } from "@dissent/shared/benchmark";
import { limit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

// CCIP-Read gateway (EIP-3668). The RecordGateway contract sends a juror-name lookup here; the answer is
// built from the database and signed, and the contract rejects anything not signed by the gateway key.
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
const hex = /^0x[0-9a-fA-F]*$/;

async function handle(sender: string | null, data: string | null) {
  const key = process.env.ENS_GATEWAY_SIGNER_KEY;
  if (!key) return Response.json({ message: "gateway signer is not configured" }, { status: 503, headers: cors });
  if (!sender || !data || !hex.test(sender) || !hex.test(data)) return Response.json({ message: "sender and data must be hex" }, { status: 400, headers: cors });
  try {
    const out = await answerLookup(data as Hex, sender as Hex, jurorRecord, (key.startsWith("0x") ? key : `0x${key}`) as Hex);
    return Response.json({ data: out.data }, { headers: cors });
  } catch (e) {
    return Response.json({ message: e instanceof Error ? e.message : "bad request" }, { status: 400, headers: cors });
  }
}

export async function GET(req: Request) {
  const limited = limit(req, "ens-gateway", 120, 60_000);
  if (limited) return limited;
  const u = new URL(req.url);
  return handle(u.searchParams.get("sender"), u.searchParams.get("data"));
}

export async function POST(req: Request) {
  const limited = limit(req, "ens-gateway", 120, 60_000);
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { sender?: string; data?: string };
  return handle(body.sender ?? null, body.data ?? null);
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}
