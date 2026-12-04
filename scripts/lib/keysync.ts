import { AccountUpdateTransaction, AccountId, PublicKey, Transaction } from "@hashgraph/sdk";
import { desiredKey, getAccount, keyFingerprint, nodeOfSdkKey, parseMirrorKey, readJuror, readVaultRules } from "@dissent/shared/chain";
import { JUROR_ROLES, type JurorRole } from "@dissent/shared/constants";
import { requireEnv } from "../env";
import { ecdsaKey, operatorClient } from "./hedera";

const URL_VAR: Record<JurorRole, string> = { chain: "JUROR_CHAIN_URL", source: "JUROR_SOURCE_URL", skeptic: "JUROR_SKEPTIC_URL" };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface Consents {
  ok: boolean;
  /** The transaction with every consenting juror's signature added (base64). */
  signedTx?: string;
  answers: { role: JurorRole; consent: boolean; reasons: string[] }[];
}

/** Asks each juror, in turn, to review and sign the frozen transaction. Stops at the first refusal. */
export async function gatherConsent(frozenWithOwnerSig: string): Promise<Consents> {
  let bytes = frozenWithOwnerSig;
  const answers: Consents["answers"] = [];
  for (const role of JUROR_ROLES) {
    const res = await fetch(`${requireEnv(URL_VAR[role]).replace(/\/$/, "")}/api/consent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-call-secret": process.env.JUROR_CALL_SECRET ?? "" },
      body: JSON.stringify({ frozenTx: bytes }),
    });
    const a = (await res.json()) as { consent?: boolean; reasons?: string[]; signedTx?: string };
    answers.push({ role, consent: !!a.consent, reasons: a.reasons ?? [`HTTP ${res.status}`] });
    if (!a.consent || !a.signedTx) return { ok: false, answers };
    bytes = a.signedTx;
  }
  return { ok: true, signedTx: bytes, answers };
}

/**
 * Rotates the vault key to match ENS: reads the jurors and threshold ENS lists, builds the account
 * update, has the owner sign it, collects each juror's consent signature, and submits it.
 * Honest note: Hedera itself accepts this with the owner's signature alone (the owner is in the vault's
 * 1-of-2 key), so the juror signatures are consent recorded on the transaction, not a lock the owner cannot open.
 */
export async function syncVaultKey(opts: { retries?: number } = {}): Promise<{ changed: boolean; txId?: string; answers?: Consents["answers"]; refused?: boolean }> {
  const client = operatorClient();
  try {
    for (let attempt = 0; ; attempt++) {
      const rules = await readVaultRules(`vault.${requireEnv("ENS_PARENT_NAME")}`);
      const jurors = await Promise.all(rules.jurors.map(readJuror));
      const owner = ecdsaKey("OWNER_DEMO_KEY").publicKey;
      const desired = desiredKey(owner, jurors.map((j) => PublicKey.fromStringECDSA(j.pubkey.replace(/^0x/, ""))), rules.threshold);
      const current = parseMirrorKey((await getAccount(rules.hederaVault)).key);
      if (keyFingerprint(current) === keyFingerprint(nodeOfSdkKey(desired))) return { changed: false };

      const tx = await new AccountUpdateTransaction().setAccountId(AccountId.fromString(rules.hederaVault)).setKey(desired).freezeWith(client).sign(ecdsaKey("OWNER_DEMO_KEY"));
      const consents = await gatherConsent(Buffer.from(tx.toBytes()).toString("base64"));
      if (!consents.ok) {
        if (attempt < (opts.retries ?? 1) - 1) {
          await sleep(6000);
          continue;
        }
        return { changed: false, refused: true, answers: consents.answers };
      }
      const final = Transaction.fromBytes(Buffer.from(consents.signedTx!, "base64"));
      const res = await final.execute(client);
      await res.getReceipt(client);
      return { changed: true, txId: res.transactionId.toString(), answers: consents.answers };
    }
  } finally {
    client.close();
  }
}
