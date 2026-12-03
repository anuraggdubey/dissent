import { Badge } from "@/components/ui/badge";
import type { DecisionStatus } from "@/lib/types";

const map: Record<DecisionStatus, { tone: "allow" | "block" | "warn" | "accent" | "neutral"; label: string }> = {
  allowed: { tone: "allow", label: "allowed" },
  blocked: { tone: "block", label: "blocked" },
  pending: { tone: "warn", label: "in session" },
  petty: { tone: "neutral", label: "petty cash" },
  overridden: { tone: "accent", label: "override" },
};

export function StatusBadge({ status }: { status: DecisionStatus }) {
  const s = map[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
