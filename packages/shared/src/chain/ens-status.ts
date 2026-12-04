import { createPublicClient, createWalletClient, http, parseAbi, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { packetToBytes } from "viem/ens";
import { ENS_KEYS } from "../constants";

const abi = parseAbi(["function setText(bytes name, string key, string value)"]);

/**
 * Writes the vault's status record from the app's own key. That key was granted exactly one permission on
 * the resolver (set the `dissent.status` text key), so it cannot touch the rules the owner keeps:
 * limit, threshold, jurors, petty cap or pause. Best effort: a failure here never affects a decision.
 */
export async function publishStatus(vaultName: string, text: string): Promise<Hex | null> {
  const key = process.env.ENS_APP_KEY;
  const resolver = process.env.ENS_RESOLVER as Hex | undefined;
  const rpc = process.env.SEPOLIA_RPC_URL;
  if (!key || !resolver || !rpc) return null;
  const account = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as Hex);
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(rpc) });
  const hash = await wallet.writeContract({ address: resolver, abi, functionName: "setText", args: [toHex(packetToBytes(vaultName)), ENS_KEYS.status, text.slice(0, 200)] });
  await createPublicClient({ chain: sepolia, transport: http(rpc) }).waitForTransactionReceipt({ hash });
  return hash;
}
