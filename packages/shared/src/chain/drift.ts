import { getAccount, leafKeys, parseMirrorKey, type KeyNode } from "./mirror";
import type { JurorRecord, VaultRules } from "./ens";

export interface DriftResult {
  ok: boolean;
  reasons: string[];
}

/**
 * Pure comparison: ENS says who the jurors are and how many must sign; the vault's real key says
 * the same thing on Hedera. Any disagreement means we refuse to run (fail closed).
 */
export function compareDrift(rules: Pick<VaultRules, "threshold" | "jurors">, jurors: JurorRecord[], vaultKey: KeyNode | null): DriftResult {
  const reasons: string[] = [];
  const onChain = new Set(leafKeys(vaultKey));

  if (jurors.length !== rules.jurors.length) reasons.push(`ENS lists ${rules.jurors.length} jurors but ${jurors.length} resolved`);
  for (const j of jurors) {
    const pk = j.pubkey.toLowerCase().replace(/^0x/, "");
    if (!pk) reasons.push(`${j.name} has no dissent.pubkey record`);
    else if (![...onChain].some((k) => k.endsWith(pk) || pk.endsWith(k))) reasons.push(`${j.name} key is not on the vault's key`);
  }

  // Vault key shape: threshold-1 list of [owner, threshold-k list of juror keys].
  const inner = vaultKey?.keys?.find((k) => k.threshold !== undefined && (k.keys?.length ?? 0) > 0);
  if (!inner) reasons.push("vault key has no juror threshold list");
  else if (inner.threshold !== rules.threshold) reasons.push(`ENS threshold is ${rules.threshold} but the vault key requires ${inner.threshold}`);

  return { ok: reasons.length === 0, reasons };
}

/** Reads the vault's real key and compares it with ENS. Throws only on I/O failure, never to hide drift. */
export async function checkDrift(rules: VaultRules, jurors: JurorRecord[]): Promise<DriftResult> {
  const acct = await getAccount(rules.hederaVault);
  return compareDrift(rules, jurors, parseMirrorKey(acct.key));
}
