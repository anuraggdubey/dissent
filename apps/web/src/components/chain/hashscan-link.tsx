import { cn } from "@/lib/cn";
import { shorten } from "@/lib/format";

type Kind = "account" | "token" | "topic" | "transaction" | "schedule" | "contract";

export function hashscanUrl(kind: Kind, id: string) {
  return `https://hashscan.io/testnet/${kind}/${encodeURIComponent(id)}`;
}

export function HashScanLink({ kind, id, label, className }: { kind: Kind; id: string; label?: string; className?: string }) {
  return (
    <a
      href={hashscanUrl(kind, id)}
      target="_blank"
      rel="noreferrer noopener"
      className={cn("font-mono text-[11px] text-accent underline decoration-accent/30 underline-offset-4 transition hover:decoration-accent", className)}
      title={`Open ${id} on HashScan`}
    >
      {label ?? shorten(id, 14, 8)}
      <span className="sr-only">(opens HashScan)</span>
    </a>
  );
}
