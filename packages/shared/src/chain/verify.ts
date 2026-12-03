import { proto } from "@hiero-ledger/proto";
import { decodeFunctionData } from "viem";
import type { Proposal } from "../schemas";
import { getSchedule, getToken, type MirrorSchedule } from "./mirror";
import { evm, routerAbi, toRaw } from "./schedule";

export interface VerifyResult {
  ok: boolean;
  reasons: string[];
}

const acct = (a?: { shardNum?: unknown; realmNum?: unknown; accountNum?: unknown } | null) =>
  a ? `${a.shardNum ?? 0}.${a.realmNum ?? 0}.${a.accountNum ?? 0}` : "";
const tokenId = (t?: { shardNum?: unknown; realmNum?: unknown; tokenNum?: unknown } | null) =>
  t ? `${t.shardNum ?? 0}.${t.realmNum ?? 0}.${t.tokenNum ?? 0}` : "";
const contractId = (c?: { shardNum?: unknown; realmNum?: unknown; contractNum?: unknown } | null) =>
  c ? `${c.shardNum ?? 0}.${c.realmNum ?? 0}.${c.contractNum ?? 0}` : "";
const num = (v: unknown) => BigInt(String(v ?? 0));

/**
 * Decodes the scheduled transaction from the mirror node and compares it with the proposal the
 * juror read from HCS. A juror signs only when every field matches: this is what stops the app
 * swapping the schedule after the vote. Pure over its inputs, so it is unit tested without a network.
 */
export function verifyScheduleBody(
  sched: Pick<MirrorSchedule, "transaction_body" | "memo" | "payer_account_id" | "deleted" | "executed_timestamp">,
  proposal: Proposal,
  ctx: { proposalId: string; router: string; decimalsIn: number; decimalsOut?: number },
): VerifyResult {
  const reasons: string[] = [];
  if (sched.deleted) reasons.push("schedule was deleted");
  if (sched.executed_timestamp) reasons.push("schedule already executed");
  if (!sched.memo.includes(ctx.proposalId)) reasons.push("schedule memo does not name this proposal");
  if (sched.payer_account_id !== proposal.vault) reasons.push(`payer is ${sched.payer_account_id}, expected the vault ${proposal.vault}`);

  let body: ReturnType<typeof proto.SchedulableTransactionBody.decode>;
  try {
    body = proto.SchedulableTransactionBody.decode(Buffer.from(sched.transaction_body, "base64"));
  } catch {
    return { ok: false, reasons: [...reasons, "scheduled body could not be decoded"] };
  }

  const amountIn = toRaw(proposal.amount, ctx.decimalsIn);

  if (proposal.action === "transfer") {
    const lists = body.cryptoTransfer?.tokenTransfers ?? [];
    if (lists.length !== 1) reasons.push(`expected one token transfer list, found ${lists.length}`);
    const list = lists[0];
    if (list) {
      if (tokenId(list.token) !== proposal.tokenIn) reasons.push("transfer token differs from the proposal");
      const t = list.transfers ?? [];
      const from = t.find((x) => num(x.amount) < 0n);
      const to = t.find((x) => num(x.amount) > 0n);
      if (t.length !== 2 || !from || !to) reasons.push("transfer must have exactly one sender and one recipient");
      else {
        if (acct(from.accountID) !== proposal.vault) reasons.push("transfer sender is not the vault");
        if (num(from.amount) !== -amountIn || num(to.amount) !== amountIn) reasons.push("transfer amount differs from the proposal");
        if (acct(to.accountID) !== proposal.recipient) reasons.push("transfer recipient differs from the proposal");
      }
    }
    return { ok: reasons.length === 0, reasons };
  }

  // swap
  const call = body.contractCall;
  if (!call) return { ok: false, reasons: [...reasons, "swap schedule does not contain a contract call"] };
  if (contractId(call.contractID) !== ctx.router) reasons.push("contract is not the configured router");
  try {
    const dec = decodeFunctionData({ abi: routerAbi, data: `0x${Buffer.from(call.functionParameters ?? []).toString("hex")}` });
    if (dec.functionName !== "swapExactTokensForTokens") reasons.push(`function is ${dec.functionName}`);
    else {
      const [inAmt, outMin, path, to] = dec.args;
      if (inAmt !== amountIn) reasons.push("swap input amount differs from the proposal");
      if (path.length !== 2 || path[0]!.toLowerCase() !== evm(proposal.tokenIn).toLowerCase() || path[1]!.toLowerCase() !== evm(proposal.tokenOut ?? "0.0.0").toLowerCase())
        reasons.push("swap path differs from the proposal");
      const vaultEvm = `0x${Number(proposal.vault.split(".")[2]).toString(16).padStart(40, "0")}`;
      if (to.toLowerCase() !== vaultEvm) reasons.push("swap output is not sent to the vault");
      if (proposal.minOut && ctx.decimalsOut !== undefined && outMin < toRaw(proposal.minOut, ctx.decimalsOut)) reasons.push("swap minimum output is below the proposal's");
    }
  } catch {
    reasons.push("swap parameters could not be decoded");
  }
  return { ok: reasons.length === 0, reasons };
}

/** Fetches the schedule and its token decimals, then verifies it against the proposal. */
export async function verifySchedule(scheduleId: string, proposalId: string, proposal: Proposal, router: string): Promise<VerifyResult> {
  const [sched, tin] = await Promise.all([getSchedule(scheduleId), getToken(proposal.tokenIn)]);
  const tout = proposal.tokenOut ? await getToken(proposal.tokenOut) : undefined;
  return verifyScheduleBody(sched, proposal, { proposalId, router, decimalsIn: Number(tin.decimals), decimalsOut: tout ? Number(tout.decimals) : undefined });
}
