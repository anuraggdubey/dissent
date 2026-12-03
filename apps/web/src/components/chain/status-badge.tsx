import { Badge } from "@/components/ui/badge";
import type { DecisionStatus } from "@/lib/types";

const map: Record<DecisionStatus, { tone: "allow" | "block" | "warn" | "accent" | "neutral"; label: string }> = {
  allowed: { tone: "allow", label: "Allowed" },
  blocked: { tone: "block", label: "Blocked" },
  pending: { tone: "warn", label: "In session" },
  petty: { tone: "neutral", label: "Petty cash" },
  overridden: { tone: "accent", label: "Owner override" },
};

export function StatusBadge({ status }: { status: DecisionStatus }) {
  const s = map[status];
  return (
    <Badge tone={s.tone} dot>
      {s.label}
    </Badge>
  );
}
