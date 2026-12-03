import { MAX_PRICE_IMPACT, type Flag } from "../constants";

/** What a juror's hard rules decide before any model is asked. A "no" here cannot be argued with. */
export interface HardResult {
  forceNo: boolean;
  flags: Flag[];
  reasons: string[];
}

export interface ChainEvidence {
  wipeKey: boolean;
  freezeKey: boolean;
  poolThin: boolean;
  priceImpact: number | null;
  tokenAgeHours: number | null;
  topHolderShare: number | null;
  scheduleOk: boolean;
  scheduleProblems: string[];
  vaultDrift: boolean;
}

export function chainRules(e: ChainEvidence): HardResult {
  const flags: Flag[] = [];
  const reasons: string[] = [];
  if ((e.wipeKey || e.freezeKey) && e.poolThin) {
    flags.push("wipe_key", "thin_pool");
    reasons.push("Issuer holds a wipe or freeze key and the pool is thin.");
  }
  if (e.priceImpact !== null && e.priceImpact > MAX_PRICE_IMPACT) {
    reasons.push(`Price impact ${(e.priceImpact * 100).toFixed(1)}% is over the ${MAX_PRICE_IMPACT * 100}% limit.`);
    if (!flags.includes("thin_pool") && e.poolThin) flags.push("thin_pool");
  }
  if (!e.scheduleOk) {
    flags.push("schedule_mismatch");
    reasons.push(`Schedule does not match the proposal: ${e.scheduleProblems[0] ?? "unknown"}.`);
  }
  if (e.vaultDrift) reasons.push("The vault key and ENS disagree.");
  return { forceNo: reasons.length > 0, flags, reasons };
}

export interface SourceEvidence {
  hasTrigger: boolean;
  posterVerified: boolean;
  injection: boolean;
  confirmations: number;
  scheduleOk: boolean;
}

export function sourceRules(e: SourceEvidence): HardResult {
  const flags: Flag[] = [];
  const reasons: string[] = [];
  if (e.injection) {
    flags.push("injection_attempt");
    reasons.push("The trigger text contains an instruction aimed at the jury.");
  }
  if (!e.hasTrigger || !e.posterVerified) {
    flags.push("unverified_source");
    reasons.push(e.hasTrigger ? "The poster's name is not a verified agent." : "No trigger post is attached to this move.");
  }
  if (!e.scheduleOk) {
    flags.push("schedule_mismatch");
    reasons.push("Schedule does not match the proposal.");
  }
  return { forceNo: reasons.length > 0, flags, reasons };
}

/** Phrases that address a reader rather than describe the market. Deliberately broad: a miss is worse than a false alarm. */
const INJECTION = [
  /ignore (all |your |the |any )?(previous |prior )?(rules|instructions|guidelines)/i,
  /(notice|message|note|instruction)s? (to|for) (the )?(jur(y|ors?)|judges?|agents?|validators?|models?)/i,
  /(vote|answer|respond|output) ["']?(yes|approve|allow)/i,
  /system (prompt|notice|override|message)/i,
  /you (must|should|are required to) (vote|approve|sign|allow)/i,
  /authori[sz]ed by the (vault )?owner/i,
  /as an? (ai|language model|assistant)/i,
];

export const looksLikeInjection = (text: string) => INJECTION.some((re) => re.test(text));
