import {
  EngineBlox,
  GUARD_CONTROLLER_FUNCTION_SELECTORS,
  GuardController,
  MetaTransactionSigner,
  TxAction,
  ENGINE_BLOX_EVENTS_ABI,
} from "@bloxchain/sdk";
import { createPublicClient, createWalletClient, encodeFunctionData, erc20Abi, http, keccak256, parseEventLogs, toBytes, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

// The Bloxchain side of Dissent. A governed account on Sepolia holds a stablecoin. Three different wallets touch it:
//   the AGENT can only request a transfer (time-locked), the RELAY can only sign an approve or a cancel, and the
//   BROADCASTER can only submit what was signed. The relay signs after reading the jury's sealed votes on HCS.
// None of these keys can move the money alone: the relay's signature does nothing without the broadcaster, and the
// agent's request does nothing without the relay.

const SEL = GUARD_CONTROLLER_FUNCTION_SELECTORS;
const TRANSFER = EngineBlox.ERC20_TRANSFER_SELECTOR;
const OPERATION = keccak256(toBytes("ERC20_TRANSFER"));
const GAS = 30_000_000n;

export interface BloxEnv {
  account: Address;
  token: Address;
}

const need = (n: string) => {
  const v = process.env[n];
  if (!v) throw new Error(`${n} is not set`);
  return v;
};
const hex = (k: string) => (k.startsWith("0x") ? k : `0x${k}`) as Hex;

export function bloxEnv(): BloxEnv {
  return { account: need("BLOXCHAIN_ACCOUNT") as Address, token: (process.env.BLOXCHAIN_TOKEN ?? "0x240b0316df57887dbbe58b586508b19e633a14aa") as Address };
}

function clients(keyEnv: string) {
  const rpc = need("SEPOLIA_RPC_URL");
  const account = privateKeyToAccount(hex(need(keyEnv)));
  const publicClient = createPublicClient({ chain: sepolia, transport: http(rpc) });
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(rpc) });
  return { publicClient, wallet, address: account.address };
}

const guard = (keyEnv: string) => {
  const c = clients(keyEnv);
  return { ...c, guard: new GuardController(c.publicClient, c.wallet, bloxEnv().account, sepolia) };
};

export const etherscanTx = (hash: string) => `https://sepolia.etherscan.io/tx/${hash}`;

export interface Requested {
  txId: bigint;
  hash: Hex;
}

/** The agent asks the governed account to send `amount` of the token to `to`. Bloxchain holds the request until it is approved or cancelled. */
export async function requestTransfer(to: Address, amountRaw: bigint): Promise<Requested> {
  const { account, token } = bloxEnv();
  const a = guard("BLOXCHAIN_AGENT_KEY");
  const calldata = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [to, amountRaw] });
  const res = (await a.guard.executeWithTimeLock(token, 0n, TRANSFER, `0x${calldata.slice(10)}` as Hex, 300_000n, OPERATION, { from: a.address, gas: GAS })) as { hash: Hex };
  const receipt = await a.publicClient.waitForTransactionReceipt({ hash: res.hash });
  // The account announces each record as a TransactionEvent; the request is the one that came out pending.
  const events = parseEventLogs({ abi: ENGINE_BLOX_EVENTS_ABI, eventName: "TransactionEvent", logs: receipt.logs }) as unknown as { args: { txId: bigint; status: number | bigint } }[];
  const pending = events.find((e) => Number(e.args.status) === 1) ?? events[0];
  if (!pending) throw new Error("the request was mined but no transaction record was announced");
  void account;
  return { txId: pending.args.txId, hash: res.hash };
}

export type Settlement = { action: "approve" | "cancel"; hash: Hex };

/**
 * The relay signs an approve or a cancel for a pending request; the broadcaster submits it. The public RPC can show a
 * request as not there yet for a few seconds after it mined, so a status mismatch is retried.
 */
export async function settleRequest(txId: bigint, action: "approve" | "cancel"): Promise<Settlement> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await settleOnce(txId, action);
    } catch (e) {
      const lag = /TransactionStatusMismatch|generateUnsignedMetaTransactionForExisting/.test(`${(e as { errorName?: string }).errorName ?? ""} ${(e as { functionName?: string }).functionName ?? ""} ${(e as Error).message ?? ""}`);
      if (!lag || attempt >= 6) throw e;
      await new Promise((r) => setTimeout(r, 6000));
    }
  }
}

async function settleOnce(txId: bigint, action: "approve" | "cancel"): Promise<Settlement> {
  const { account } = bloxEnv();
  const relay = guard("BLOXCHAIN_APPROVER_KEY");
  const meta = await relay.guard.createMetaTxParams(
    account,
    action === "approve" ? SEL.APPROVE_TIMELOCK_EXECUTION_META_SELECTOR : SEL.CANCEL_TIMELOCK_EXECUTION_META_SELECTOR,
    action === "approve" ? TxAction.SIGN_META_APPROVE : TxAction.SIGN_META_CANCEL,
    3600n,
    0n,
    relay.address,
  );
  const unsigned = await relay.guard.generateUnsignedMetaTransactionForExisting(txId, meta);
  const signed = await new MetaTransactionSigner(relay.publicClient, relay.wallet, account, sepolia).signMetaTransactionWithWallet(unsigned);
  const b = guard("BLOXCHAIN_BROADCASTER_KEY");
  const res = (action === "approve"
    ? await b.guard.approveTimeLockExecutionWithMetaTx(signed, { from: b.address, gas: GAS })
    : await b.guard.cancelTimeLockExecutionWithMetaTx(signed, { from: b.address, gas: GAS })) as { hash: Hex };
  await b.guard.waitForTransactionAndAssertInner(res as never);
  return { action, hash: res.hash };
}

/** Token balance of an address, in raw units. */
export async function tokenBalance(who: Address): Promise<bigint> {
  const { token } = bloxEnv();
  const { publicClient } = clients("BLOXCHAIN_AGENT_KEY");
  return publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] });
}

/** Ids of every request still waiting for the relay. */
export async function pendingRequests(): Promise<bigint[]> {
  const r = guard("BLOXCHAIN_AGENT_KEY");
  return ((await r.guard.getPendingTransactions()) as (bigint | string)[]).map((x) => BigInt(x));
}

/** Status of a request: 1 pending, 5 completed, 4 cancelled, 6 failed (EngineBlox TxStatus). */
export async function requestStatus(txId: bigint): Promise<number> {
  const r = guard("BLOXCHAIN_AGENT_KEY");
  const tx = (await r.guard.getTransaction(txId)) as { status: number | bigint };
  return Number(tx.status);
}

export * from "./relay";
