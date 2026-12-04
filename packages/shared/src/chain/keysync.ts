import { KeyList, PublicKey, type Key } from "@hashgraph/sdk";
import { canonical } from "../replay";
import { leafKeys, type KeyNode } from "./mirror";

// The vault key is KeyList(1 of 2)[ owner, Threshold(k of n)[ juror keys ] ]. When ENS and the key disagree,
// the owner rotates the key to match ENS, and each juror signs the rotation only if it matches ENS too.

/** A key tree reduced to a canonical string, so a mirror-node key and an SDK key can be compared. */
export function keyFingerprint(node: KeyNode | null | undefined): string {
  const norm = (n: KeyNode): unknown => {
    if (n.key) return { k: n.key.toLowerCase().replace(/^0x/, "") };
    const kids = (n.keys ?? []).map((c) => canonical(norm(c))).sort();
    return { t: n.threshold ?? kids.length, c: kids };
  };
  return node ? canonical(norm(node)) : "none";
}

/** Reads an SDK key (as found in a transaction) into the same shape the mirror node gives. */
export function nodeOfSdkKey(k: Key | null | undefined): KeyNode | null {
  if (!k) return null;
  if (k instanceof KeyList) return { threshold: k.threshold ?? undefined, keys: k.toArray().map((c) => nodeOfSdkKey(c)!) };
  return { key: (k as PublicKey).toStringRaw().toLowerCase() };
}

/** What the vault key should be, given the owner's key and what ENS says about the jurors. */
export function desiredKey(owner: PublicKey, jurors: PublicKey[], threshold: number): KeyList {
  return new KeyList([owner, new KeyList(jurors, threshold)], 1);
}

/** The owner's leaf key: the one leaf of the current vault key that is not a juror key. */
export function ownerLeaf(current: KeyNode | null, jurorPubkeys: string[]): string | null {
  const jurors = jurorPubkeys.map((j) => j.toLowerCase().replace(/^0x/, ""));
  const isJuror = (k: string) => jurors.some((j) => k.endsWith(j) || j.endsWith(k));
  const others = leafKeys(current).filter((k) => !isJuror(k));
  return others.length === 1 ? others[0]! : null;
}
