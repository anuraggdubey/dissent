import { ArrowUpRight } from "lucide-react";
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
      className={cn("group inline-flex items-center gap-1 font-mono text-[11px] text-accent transition hover:text-accent-2", className)}
      title={`Open ${id} on HashScan`}
    >
      {label ?? shorten(id, 14, 8)}
      <ArrowUpRight className="size-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
      <span className="sr-only">(opens HashScan)</span>
    </a>
  );
}
