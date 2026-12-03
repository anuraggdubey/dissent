import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Vault } from "@/lib/types";

export function checkDrift(v: Vault) {
  const missing = v.rules.jurors.filter((j) => !v.keyJurors.includes(j));
  const extra = v.keyJurors.filter((j) => !v.rules.jurors.includes(j));
  const thresholdMismatch = v.rules.threshold !== v.keyThreshold;
  return { ok: missing.length === 0 && extra.length === 0 && !thresholdMismatch, missing, extra, thresholdMismatch };
}

export function DriftBadge({ vault }: { vault: Vault }) {
  const d = checkDrift(vault);
  return d.ok ? (
    <Badge tone="allow" dot>
      <ShieldCheck className="size-3.5" aria-hidden /> ENS and key agree
    </Badge>
  ) : (
    <Badge tone="block" dot>
      <ShieldAlert className="size-3.5" aria-hidden /> Drift: refusing to run
    </Badge>
  );
}
