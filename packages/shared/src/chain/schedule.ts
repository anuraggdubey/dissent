import {
  AccountId,
  Client,
  ContractExecuteTransaction,
  ContractId,
  PrivateKey,
  ScheduleCreateTransaction,
  ScheduleDeleteTransaction,
  ScheduleId,
  Timestamp,
  TokenId,
  TransferTransaction,
} from "@hashgraph/sdk";
import { encodeFunctionData, parseAbi } from "viem";
import { getToken } from "./mirror";

export const routerAbi = parseAbi([
  "function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) returns (uint256[] amounts)",
]);

export interface MoveSpec {
  action: "swap" | "transfer";
  vault: string;
  tokenIn: string;
  tokenOut?: string;
  /** Whole-token amount as a decimal string. */
  amount: string;
  recipient?: string;
  /** Minimum output for a swap, in whole tokens. Zero accepts any output. */
  minOut?: string;
}

export const toRaw = (amount: string, decimals: number): bigint => {
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole! + frac.padEnd(decimals, "0").slice(0, decimals));
};

export const evm = (id: string) => `0x${TokenId.fromString(id).toSolidityAddress()}` as `0x${string}`;

/** The exact transaction a vault move turns into. Jurors rebuild this from the proposal to verify it. */
export async function buildMove(spec: MoveSpec, opts: { router: string; deadlineSec?: number }) {
  const tIn = await getToken(spec.tokenIn);
  const amountIn = toRaw(spec.amount, Number(tIn.decimals));
  const vault = AccountId.fromString(spec.vault);

  if (spec.action === "transfer") {
    if (!spec.recipient) throw new Error("transfer needs a recipient");
    return new TransferTransaction()
      .addTokenTransfer(spec.tokenIn, vault, -Number(amountIn))
      .addTokenTransfer(spec.tokenIn, AccountId.fromString(spec.recipient), Number(amountIn));
  }

  if (!spec.tokenOut) throw new Error("swap needs tokenOut");
  const tOut = await getToken(spec.tokenOut);
  const minOut = toRaw(spec.minOut ?? "0", Number(tOut.decimals));
  const vaultEvm = `0x${vault.toSolidityAddress()}` as `0x${string}`;
  const data = encodeFunctionData({
    abi: routerAbi,
    functionName: "swapExactTokensForTokens",
    args: [amountIn, minOut, [evm(spec.tokenIn), evm(spec.tokenOut)], vaultEvm, BigInt(Math.floor(Date.now() / 1000) + (opts.deadlineSec ?? 900))],
  });
  return new ContractExecuteTransaction()
    .setContractId(ContractId.fromString(opts.router))
    .setGas(1_500_000)
    .setFunctionParameters(Buffer.from(data.slice(2), "hex"));
}

export interface CreatedSchedule {
  scheduleId: string;
  txId: string;
}

/**
 * Wraps the move in a scheduled transaction with NO juror signatures. The operator only pays; it
 * can delete the schedule (admin key) but cannot make it execute. The payer is the vault, so a
 * scheduled swap runs with the vault as the caller and needs the vault's key to execute. Two juror signatures, or the
 * owner, are what trigger execution.
 */
export async function createSchedule(
  client: Client,
  inner: TransferTransaction | ContractExecuteTransaction,
  opts: { memo: string; adminKey: PrivateKey; ttlSec?: number; /** The vault. A scheduled contract call runs as its payer, so the payer MUST be the vault. */ payer: string },
): Promise<CreatedSchedule> {
  const expiry = Timestamp.fromDate(new Date(Date.now() + (opts.ttlSec ?? 600) * 1000));
  const tx = await new ScheduleCreateTransaction()
    .setScheduledTransaction(inner)
    .setScheduleMemo(opts.memo.slice(0, 100))
    .setPayerAccountId(AccountId.fromString(opts.payer))
    .setAdminKey(opts.adminKey.publicKey)
    .setExpirationTime(expiry)
    .freezeWith(client)
    .sign(opts.adminKey);
  const res = await tx.execute(client);
  const receipt = await res.getReceipt(client);
  return { scheduleId: receipt.scheduleId!.toString(), txId: res.transactionId.toString() };
}

export async function deleteSchedule(client: Client, scheduleId: string, adminKey: PrivateKey): Promise<string> {
  const tx = await new ScheduleDeleteTransaction().setScheduleId(ScheduleId.fromString(scheduleId)).freezeWith(client).sign(adminKey);
  const res = await tx.execute(client);
  await res.getReceipt(client);
  return res.transactionId.toString();
}
