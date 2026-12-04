import "./env";
import { encodeFunctionData, parseAbi, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { requireEnv } from "./env";
import { saveEnv } from "./lib/hedera";
import { account, publicClient, resolverAbi, send, walletClient } from "./lib/ens";

// Step 118, Enhanced Access Control: the app gets its own key, and that key may write exactly one text
// key on the resolver, `dissent.status`. The owner keeps every rule record.
const resolver = requireEnv("ENS_RESOLVER") as Hex;
const grantAbi = parseAbi(["function grantSetterRoles(bytes setter, address account) returns (bool)"]);

async function main() {
  let key = process.env.ENS_APP_KEY;
  if (!key) {
    key = generatePrivateKey();
    saveEnv("ENS_APP_KEY", key);
    console.log("generated the app key (saved to .env.local, not printed)");
  }
  const app = privateKeyToAccount(key as Hex);
  console.log(`app account ${app.address}`);

  const balance = await publicClient.getBalance({ address: app.address });
  if (balance < 2_000_000_000_000_000n) {
    const hash = await walletClient.sendTransaction({ account, to: app.address, value: 5_000_000_000_000_000n, chain: walletClient.chain });
    await publicClient.waitForTransactionReceipt({ hash });
    console.log("funded the app account with 0.005 Sepolia ETH for gas");
  }

  // The setter is calldata for setText with only the key filled in; the resolver derives the role and resource from it.
  const setter = encodeFunctionData({ abi: resolverAbi, functionName: "setText", args: ["0x", "dissent.status", ""] });
  await send({ address: resolver, abi: grantAbi, functionName: "grantSetterRoles", args: [setter, app.address] });
  console.log("granted: the app may set the dissent.status text key, and nothing else");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
