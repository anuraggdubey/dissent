// SaucerSwap testnet contracts. Verified on docs.saucerswap.finance/developers/contracts.
// V2 pool creation is DAO-permissioned, so our demo pools are V1 (permissionless, token/token).
export const SAUCERSWAP = {
  v1Factory: "0.0.9959",
  v1Router: "0.0.19264",
  v2SwapRouter: "0.0.1414040",
  v2Quoter: "0.0.1390002",
  whbarToken: "0.0.15058",
} as const;
