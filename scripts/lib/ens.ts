import { createPublicClient, createWalletClient, http, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { requireEnv } from "../env";

// ENSv2 on Sepolia. Source: docs.ens.domains/learn/deployments (checked Dec 3, 2026).
export const ENS = {
  ethRegistrar: "0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3",
  verifiableFactory: "0xda70306c98e97ece36f997a21368e53298572991",
  userRegistryImpl: "0x9bd8a88719068d09ecee662f36c0e3856708366a",
  publicResolver: "0xdc4a563d00f5c3012b699794eb9e13a561be386f",
  permissionedResolverImpl: "0x115eb53f0c60696633855f90b138178fb40b2b2c",
  mockUsdc: "0x240b0316df57887dbbe58b586508b19e633a14aa",
} as const satisfies Record<string, Hex>;

// Role bits from RegistryRolesLib. Admin roles are the same bit shifted 128 higher.
const r = (shift: bigint) => 1n << shift;
const withAdmin = (b: bigint) => b | (b << 128n);
export const ROLES = {
  registrar: withAdmin(r(0n)),
  renew: withAdmin(r(16n)),
  setSubregistry: withAdmin(r(20n)),
  setResolver: withAdmin(r(24n)),
};
export const OWNER_ROOT_ROLES = ROLES.registrar | ROLES.renew | ROLES.setSubregistry | ROLES.setResolver;
export const NAME_TOKEN_ROLES = ROLES.renew | ROLES.setSubregistry | ROLES.setResolver;

export const registrarAbi = parseAbi([
  "function isAvailable(string label) view returns (bool)",
  "function MIN_COMMITMENT_AGE() view returns (uint64)",
  "function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256 base, uint256 premium)",
  "function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)",
  "function commit(bytes32 commitment)",
  "function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256)",
]);
export const registryAbi = parseAbi([
  "function setResolver(uint256 anyId, address resolver)",
  "function register(string label, address owner, address registry, address resolver, uint256 roleBitmap, uint64 expiry) returns (uint256)",
  "function getSubregistry(string label) view returns (address)",
  "function getResolver(string label) view returns (address)",
  "function findOwner(string label) view returns (address)",
]);
export const factoryAbi = parseAbi([
  "function deployProxy(address implementation, uint256 salt, bytes data) returns (address)",
  "function predictProxyAddress(address deployer, uint256 salt) view returns (address)",
]);
export const userRegistryAbi = parseAbi(["function initialize((address account, uint256 roleBitmap)[] grants)"]);
export const mockUsdcAbi = parseAbi([
  "function mint(address to, uint256 amount)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
]);
// ENSv2 PermissionedResolver: setters take the DNS-encoded name; reads still take the namehash.
export const resolverAbi = parseAbi([
  "function setText(bytes name, string key, string value)",
  "function text(bytes32 node, string key) view returns (string)",
  "function multicall(bytes[] calls) returns (bytes[])",
  "function initialize((address account, uint256 roleBitmap)[] grants, bytes[] calls)",
]);
const setBit = (shift: bigint) => (1n << shift) | (1n << (shift + 128n));
// Root-level resolver roles for the owner: set text, address, name and data records.
export const RESOLVER_OWNER_ROLES = setBit(0n) | setBit(4n) | setBit(20n) | setBit(24n);

export const account = privateKeyToAccount(requireEnv("DEPLOYER_KEY") as Hex);
export const publicClient = createPublicClient({ chain: sepolia, transport: http(requireEnv("SEPOLIA_RPC_URL")) });
export const walletClient = createWalletClient({ account, chain: sepolia, transport: http(requireEnv("SEPOLIA_RPC_URL")) });

export async function send(request: Parameters<typeof walletClient.writeContract>[0]) {
  const hash = await walletClient.writeContract(request);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`tx reverted: ${hash}`);
  return hash;
}
