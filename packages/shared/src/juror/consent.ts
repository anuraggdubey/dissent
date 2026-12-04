import { AccountId, AccountUpdateTransaction, Transaction } from "@hashgraph/sdk";
import { desiredKey, getAccount, keyFingerprint, nodeOfSdkKey, ownerLeaf, parseMirrorKey, readJuror, readVaultRules } from "../chain";
import { PublicKey } from "@hashgraph/sdk";
import type { JurorRole } from "../constants";
import { jurorConfig } from "./config";

export interface Consent {
  role: JurorRole;
  consent: boolean;
  reasons: string[];
  /** The frozen transaction with this juror's signature added (base64), present only when the juror consents. Pass it on to the next signer. */
  signedTx?: string;
}

/**
 * A juror's answer to a proposed key rotation. It signs only if the frozen transaction is an account
 * update of the ENS vault account whose new key is exactly what ENS says it should be: the same owner
 * key, and a threshold list of the jurors and threshold ENS lists. Anything else gets a reasoned no.
 */
export async function reviewKeyUpdate(role: JurorRole, frozenTxBase64: string): Promise<Consent> {
  const no = (...reasons: string[]): Consent => ({ role, consent: false, reasons });
  let tx: Transaction;
  try {
    tx = Transaction.fromBytes(Buffer.from(frozenTxBase64, "base64"));
  } catch {
    return no("the transaction could not be decoded");
  }
  if (!(tx instanceof AccountUpdateTransaction)) return no("this is not an account update");

  const rules = await readVaultRules(`vault.${process.env.ENS_PARENT_NAME}`);
  if (tx.accountId?.toString() !== AccountId.fromString(rules.hederaVault).toString()) return no(`it updates ${tx.accountId}, not the vault ${rules.hederaVault}`);
  if (!tx.key) return no("it does not change the key");

  const jurors = await Promise.all(rules.jurors.map(readJuror));
  const current = parseMirrorKey((await getAccount(rules.hederaVault)).key);
  const owner = ownerLeaf(current, jurors.map((j) => j.pubkey));
  if (!owner) return no("the vault's current key has no single owner key to keep");

  const expected = desiredKey(
    PublicKey.fromStringECDSA(owner),
    jurors.map((j) => PublicKey.fromStringECDSA(j.pubkey.replace(/^0x/, ""))),
    rules.threshold,
  );
  if (keyFingerprint(nodeOfSdkKey(tx.key)) !== keyFingerprint(nodeOfSdkKey(expected))) return no("the new key is not the one ENS describes (owner, jurors and threshold)");

  const cfg = jurorConfig(role);
  const signed = await tx.sign(cfg.key);
  return { role, consent: true, reasons: [], signedTx: Buffer.from(signed.toBytes()).toString("base64") };
}
