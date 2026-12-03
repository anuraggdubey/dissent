import "./env";
import {
  AccountAllowanceApproveTransaction,
  AccountId,
  AccountUpdateTransaction,
  ContractExecuteTransaction,
  ContractId,
  Hbar,
  HbarUnit,
  TokenId,
} from "@hashgraph/sdk";
import { encodeFunctionData, parseAbi } from "viem";
import { requireEnv } from "./env";
import { hashscan, operatorClient, saveEnv } from "./lib/hedera";
import { SAUCERSWAP } from "./lib/saucerswap";

const client = operatorClient();
const operatorId = AccountId.fromString(requireEnv("HEDERA_OPERATOR_ID"));
const router = ContractId.fromString(SAUCERSWAP.v1Router);
const mirror = "https://testnet.mirrornode.hedera.com/api/v1";

const routerAbi = parseAbi([
  "function addLiquidityNewPool(address tokenA, address tokenB, uint256 amountADesired, uint256 amountBDesired, uint256 amountAMin, uint256 amountBMin, address to, uint256 deadline) payable returns (uint256 amountA, uint256 amountB, uint256 liquidity)",
]);
const factoryAbi = parseAbi([
  "function pairCreateFee() view returns (uint256)",
  "function getPair(address tokenA, address tokenB) view returns (address pair)",
]);

interface Side { id: string; decimals: number; whole: number }
interface PoolSpec { envVar: string; label: string; a: Side; b: Side }

const usdc = requireEnv("TOKEN_USDC_ID");
const pools: PoolSpec[] = [
  { envVar: "POOL_LEGIT_ADDRESS", label: "DUSD/DLEG deep", a: { id: usdc, decimals: 6, whole: 50_000 }, b: { id: requireEnv("TOKEN_LEGIT_ID"), decimals: 8, whole: 500_000 } },
  { envVar: "POOL_SCAM_ADDRESS", label: "DUSD/DSCAM thin", a: { id: usdc, decimals: 6, whole: 500 }, b: { id: requireEnv("TOKEN_SCAM_ID"), decimals: 8, whole: 5_000 } },
  { envVar: "POOL_FAKE_ADDRESS", label: "DUSD/DHYPE", a: { id: usdc, decimals: 6, whole: 20_000 }, b: { id: requireEnv("TOKEN_FAKE_ID"), decimals: 8, whole: 200_000 } },
];

const evm = (id: string) => `0x${TokenId.fromString(id).toSolidityAddress()}` as `0x${string}`;
const raw = (s: Side) => BigInt(s.whole) * 10n ** BigInt(s.decimals);
const hex = (data: string) => Buffer.from(data.slice(2), "hex");

async function ethCall(to: string, data: string): Promise<string> {
  const r = await fetch(`${mirror}/contracts/call`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ to: `0x${ContractId.fromString(to).toSolidityAddress()}`, data }),
  });
  return ((await r.json()) as { result: string }).result;
}

async function getPair(a: string, b: string): Promise<string> {
  const data = encodeFunctionData({ abi: factoryAbi, functionName: "getPair", args: [evm(a), evm(b)] });
  return `0x${(await ethCall(SAUCERSWAP.v1Factory, data)).slice(-40)}`;
}

async function creationFee(): Promise<Hbar> {
  const tinycent = BigInt(await ethCall(SAUCERSWAP.v1Factory, encodeFunctionData({ abi: factoryAbi, functionName: "pairCreateFee" })));
  const rate = (await fetch(`${mirror}/network/exchangerate`).then((r) => r.json())) as {
    current_rate: { cent_equivalent: number; hbar_equivalent: number };
  };
  const centPerHbar = rate.current_rate.cent_equivalent / rate.current_rate.hbar_equivalent;
  // tinycent is 1e-8 cent. Add a 10% cushion for rate movement.
  const tinybar = Math.ceil((Number(tinycent) / centPerHbar) * 1.1);
  return Hbar.from(tinybar, HbarUnit.Tinybar);
}

// ECDSA accounts must be addressed by their EVM alias (the long-zero form fails LP transfers).
const operatorEvm = `0x${(await fetch(`${mirror}/accounts/${operatorId}`).then((r) => r.json()).then((a: any) => a.evm_address.slice(2)))}` as `0x${string}`;

async function main() {
  // The operator receives each LP token, so let it auto-associate.
  await (await new AccountUpdateTransaction().setAccountId(operatorId).setMaxAutomaticTokenAssociations(-1).execute(client)).getReceipt(client);

  // Router spends the operator's tokens.
  const approve = new AccountAllowanceApproveTransaction();
  approve.approveTokenAllowance(usdc, operatorId, router, 100_000 * 10 ** 6);
  for (const p of pools.slice(0)) {
    if (p.b.id !== usdc) approve.approveTokenAllowance(p.b.id, operatorId, router, p.b.whole * 10 ** p.b.decimals);
  }
  await (await approve.execute(client)).getReceipt(client);

  const fee = await creationFee();
  console.log(`pool creation fee: ${fee.toString()}`);

  for (const p of pools) {
    const existing = await getPair(p.a.id, p.b.id);
    if (!/^0x0{40}$/.test(existing)) {
      saveEnv(p.envVar, existing);
      console.log(`${p.label}: already exists ${existing}`);
      continue;
    }
    const tx = await new ContractExecuteTransaction()
      .setContractId(router)
      .setGas(12_000_000)
      .setPayableAmount(fee)
      .setFunctionParameters(
        hex(
          encodeFunctionData({
            abi: routerAbi,
            functionName: "addLiquidityNewPool",
            args: [
              evm(p.a.id), evm(p.b.id), raw(p.a), raw(p.b), 0n, 0n,
              operatorEvm,
              BigInt(Math.floor(Date.now() / 1000) + 1800),
            ],
          }),
        ),
      )
      .execute(client);
    await tx.getReceipt(client);
    await new Promise((r) => setTimeout(r, 6000));
    const pair = await getPair(p.a.id, p.b.id);
    saveEnv(p.envVar, pair);
    console.log(`${p.label}: pool ${pair}  ${hashscan("transaction", tx.transactionId.toString())}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.close());
