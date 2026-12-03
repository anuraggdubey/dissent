import { cn } from "@/lib/cn";

export function VoteChip({ vote, className }: { vote: "yes" | "no"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
        vote === "yes" ? "border-allow/30 bg-allow-dim text-allow" : "border-block/30 bg-block-dim text-block",
        className,
      )}
    >
      {vote}
    </span>
  );
}
