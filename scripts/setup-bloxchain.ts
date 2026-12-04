import "./env";
import { EngineBlox, GUARD_CONTROLLER_FUNCTION_SELECTORS, GUARD_CONTROLLER_OPERATION_TYPES, GuardConfigActionType, MetaTransactionSigner, RUNTIME_RBAC_FUNCTION_SELECTORS, RUNTIME_RBAC_OPERATION_TYPES, RoleConfigActionType, TxAction, encodeAddFunctionToRole, encodeAddWallet, encodeCreateRole, guardConfigBatchExecutionParams, resolveHandlerForSelectors, roleConfigBatchExecutionParams } from "@bloxchain/sdk";
import { encodeAbiParameters, formatEther, keccak256, parseAbi, parseEventLogs, toBytes, type Address, type Hex } from "viem";
import { generatePrivateKey } from "viem/accounts";
import { ENS } from "./lib/ens";
import { KEYS, guardAs, guardDefinitions, factoryFor, publicClient, rbacAs, rbacDefinitions, walletFor, who } from "./lib/blox";
import { saveEnv } from "./lib/hedera";
import { sepolia } from "viem/chains";

// Steps 48 to 50: a governed Bloxchain account on Sepolia that the jury relay approves or cancels.
//   owner      holds setup (deployer key)                     broadcaster  submits every signed meta-transaction
//   agent      may only REQUEST a transfer (time-locked)       relay        may only SIGN an approve or a cancel
// Idempotent: it reads before it writes. Needs: pnpm --filter @dissent/contracts build is NOT required.
const owner = who(KEYS.owner);
const broadcaster = who(KEYS.broadcaster);
const AGENT_ROLE_NAME = "DISSENT_AGENT";
const RELAY_ROLE_NAME = "DISSENT_JURY_RELAY";
const roleHash = (name: string) => keccak256(toBytes(name));
const TRANSFER = EngineBlox.ERC20_TRANSFER_SELECTOR;
const TOKEN = ENS.mockUsdc as Address;
const tokenAbi = parseAbi(["function mint(address to, uint256 amount)", "function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"]);
const bitmap = (...a: number[]) => a.reduce((m, x) => m | (1 << x), 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ensureGas() {
  for (const k of ["agent", "relay", "broadcaster"] as const) {
    const a = who(KEYS[k]).address;
    if ((await publicClient.getBalance({ address: a })) < 1_000_000_000_000_000n) {
      await publicClient.waitForTransactionReceipt({ hash: await walletFor(KEYS.owner).sendTransaction({ to: a, value: 3_000_000_000_000_000n }) });
      console.log(`${k} funded with 0.003 Sepolia ETH`);
    }
  }
}

async function ensureAccount(): Promise<Address> {
  if (process.env.BLOXCHAIN_ACCOUNT) return process.env.BLOXCHAIN_ACCOUNT as Address;
  if (!process.env.BLOXCHAIN_RECOVERY_KEY) saveEnv("BLOXCHAIN_RECOVERY_KEY", generatePrivateKey());
  let hash = process.env.BLOXCHAIN_MINT_TX as Hex | undefined;
  if (!hash) {
    // The factory's floor is above one day, so the time lock is two days. It only bounds the direct path; the relay uses signed meta approvals.
    const res = await factoryFor(KEYS.owner).cloneBlox({ initialOwner: owner.address, broadcaster: broadcaster.address, recovery: who(KEYS.recovery).address, timeLockPeriodSec: 172_800n }, { from: owner.address });
    hash = (res as { hash: Hex }).hash;
    saveEnv("BLOXCHAIN_MINT_TX", hash);
  }
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const [ev] = parseEventLogs({ abi: parseAbi(["event BloxCloned(address indexed original, address indexed clone, address indexed initialOwner)"]), logs: receipt.logs });
  saveEnv("BLOXCHAIN_ACCOUNT", ev!.args.clone);
  return ev!.args.clone;
}

/** Runs one owner-signed, broadcaster-submitted config batch, then checks the inner record really completed. */
async function runBatch(kind: "guard" | "role", account: Address, params: Hex) {
  const asOwner = kind === "guard" ? guardAs(KEYS.owner, account) : rbacAs(KEYS.owner, account);
  const meta = await asOwner.createMetaTxParams(
    account,
    kind === "guard" ? GUARD_CONTROLLER_FUNCTION_SELECTORS.GUARD_CONFIG_BATCH_META_SELECTOR : RUNTIME_RBAC_FUNCTION_SELECTORS.ROLE_CONFIG_BATCH_META_SELECTOR,
    TxAction.SIGN_META_REQUEST_AND_APPROVE,
    3600n,
    0n,
    owner.address,
  );
  const unsigned = await asOwner.generateUnsignedMetaTransactionForNew(
    owner.address,
    account,
    0n,
    10_000_000n,
    kind === "guard" ? GUARD_CONTROLLER_OPERATION_TYPES.CONTROLLER_CONFIG_BATCH : RUNTIME_RBAC_OPERATION_TYPES.ROLE_CONFIG_BATCH,
    kind === "guard" ? GUARD_CONTROLLER_FUNCTION_SELECTORS.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR : RUNTIME_RBAC_FUNCTION_SELECTORS.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,
    params,
    meta,
  );
  const signed = await new MetaTransactionSigner(publicClient, walletFor(KEYS.owner), account, sepolia).signMetaTransactionWithWallet(unsigned);
  const asBroadcaster = kind === "guard" ? guardAs(KEYS.broadcaster, account) : rbacAs(KEYS.broadcaster, account);
  const res = kind === "guard" ? await (asBroadcaster as ReturnType<typeof guardAs>).guardConfigBatchRequestAndApprove(signed, { from: broadcaster.address, gas: 30_000_000n }) : await (asBroadcaster as ReturnType<typeof rbacAs>).roleConfigBatchRequestAndApprove(signed, { from: broadcaster.address, gas: 30_000_000n });
  await (asBroadcaster as ReturnType<typeof guardAs>).waitForTransactionAndAssertInner(res);
  console.log(`${kind} batch applied: ${(res as { hash: Hex }).hash}`);
}

async function main() {
  await ensureGas();
  const account = await ensureAccount();
  console.log(`governed account ${account}  https://sepolia.etherscan.io/address/${account}`);

  // Fund the account with the mock stablecoin it will move (mint is open on the ENS test token).
  const have = await publicClient.readContract({ address: TOKEN, abi: tokenAbi, functionName: "balanceOf", args: [account] });
  if (have < 1_000n * 10n ** 6n) {
    const h = await walletFor(KEYS.owner).writeContract({ address: TOKEN, abi: tokenAbi, functionName: "mint", args: [account, 2_000n * 10n ** 6n] });
    await publicClient.waitForTransactionReceipt({ hash: h });
    console.log("account funded with 2,000 mock USDC");
  }

  const guard = guardAs(KEYS.owner, account);
  // Lock 2: the token is whitelisted for transfer(address,uint256).
  const targets = await guard.getFunctionWhitelistTargets(TRANSFER, owner.address);
  if (!targets.map((t) => t.toLowerCase()).includes(TOKEN.toLowerCase())) {
    const actions = [{ actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAbiParameters([{ type: "bytes4" }, { type: "address" }], [TRANSFER, TOKEN]) }];
    await runBatch("guard", account, guardConfigBatchExecutionParams(publicClient, guardDefinitions, actions));
    await sleep(8000);
  } else console.log("token already whitelisted");

  // Lock 3: two runtime roles, and the grants. The agent only requests; the relay only signs; the broadcaster only submits.
  const rbac = rbacAs(KEYS.owner, account);
  const supported = (await rbac.getSupportedRoles()) as Hex[];
  const handlers = {
    request: GUARD_CONTROLLER_FUNCTION_SELECTORS.EXECUTE_WITH_TIMELOCK_SELECTOR,
    approve: GUARD_CONTROLLER_FUNCTION_SELECTORS.APPROVE_TIMELOCK_EXECUTION_META_SELECTOR,
    cancel: GUARD_CONTROLLER_FUNCTION_SELECTORS.CANCEL_TIMELOCK_EXECUTION_META_SELECTOR,
  };
  const grant = (role: Hex, actions: number[], hs: Hex[], selector: Hex = TRANSFER) => ({
    actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
    data: encodeAddFunctionToRole(publicClient, rbacDefinitions, role, { functionSelector: selector, grantedActionsBitmap: bitmap(...actions), handlerForSelectors: hs }),
  });
  // A grant on a handler (not only on the transfer) is also needed: the engine checks permission on the handler's own selector.
  const hasGrant = async (role: Hex, sel: Hex) => ((await rbac.getActiveRolePermissions(role)) as { functionSelector: Hex }[]).some((p) => p.functionSelector.toLowerCase() === sel.toLowerCase());
  const roleActions: { actionType: RoleConfigActionType; data: Hex }[] = [];
  if (!supported.includes(roleHash(AGENT_ROLE_NAME) as Hex)) {
    roleActions.push({ actionType: RoleConfigActionType.CREATE_ROLE, data: encodeCreateRole(publicClient, rbacDefinitions, AGENT_ROLE_NAME, 1n) });
    roleActions.push({ actionType: RoleConfigActionType.ADD_WALLET, data: encodeAddWallet(publicClient, rbacDefinitions, roleHash(AGENT_ROLE_NAME) as Hex, who(KEYS.agent).address) });
    roleActions.push(grant(roleHash(AGENT_ROLE_NAME) as Hex, [TxAction.EXECUTE_TIME_DELAY_REQUEST], [handlers.request]));
  }
  if (!supported.includes(roleHash(RELAY_ROLE_NAME) as Hex)) {
    roleActions.push({ actionType: RoleConfigActionType.CREATE_ROLE, data: encodeCreateRole(publicClient, rbacDefinitions, RELAY_ROLE_NAME, 1n) });
    roleActions.push({ actionType: RoleConfigActionType.ADD_WALLET, data: encodeAddWallet(publicClient, rbacDefinitions, roleHash(RELAY_ROLE_NAME) as Hex, who(KEYS.relay).address) });
    roleActions.push(grant(roleHash(RELAY_ROLE_NAME) as Hex, [TxAction.SIGN_META_APPROVE, TxAction.SIGN_META_CANCEL], [handlers.approve, handlers.cancel]));
  }
  for (const [name, sel, actions] of [
    [AGENT_ROLE_NAME, handlers.request, [TxAction.EXECUTE_TIME_DELAY_REQUEST]],
    [RELAY_ROLE_NAME, handlers.approve, [TxAction.SIGN_META_APPROVE]],
    [RELAY_ROLE_NAME, handlers.cancel, [TxAction.SIGN_META_CANCEL]],
  ] as const) {
    const role = roleHash(name) as Hex;
    if (supported.includes(role) && !(await hasGrant(role, sel))) roleActions.push(grant(role, [...actions], await resolveHandlerForSelectors(guard, sel), sel));
  }
  const perms = (await rbac.getActiveRolePermissions(EngineBlox.BROADCASTER_ROLE as Hex)) as { functionSelector: Hex }[];
  if (!perms.some((p) => p.functionSelector.toLowerCase() === TRANSFER.toLowerCase())) roleActions.push(grant(EngineBlox.BROADCASTER_ROLE as Hex, [TxAction.EXECUTE_META_APPROVE, TxAction.EXECUTE_META_CANCEL], [handlers.approve, handlers.cancel]));
  if (roleActions.length) await runBatch("role", account, roleConfigBatchExecutionParams(publicClient, rbacDefinitions, roleActions));
  else console.log("roles already set");

  saveEnv("BLOXCHAIN_TOKEN", TOKEN);
  console.log(`done. balance ${formatEther(await publicClient.getBalance({ address: owner.address }))} ETH left on the owner`);
  void sleep;
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e?.userMessage ?? e?.shortMessage ?? e);
    process.exit(1);
  });
