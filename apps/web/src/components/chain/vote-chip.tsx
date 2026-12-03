import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";

export function VoteChip({ vote, className }: { vote: "yes" | "no"; className?: string }) {
  const yes = vote === "yes";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]",
        yes ? "bg-allow-soft text-allow" : "bg-block-soft text-block",
        className,
      )}
    >
      {yes ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
      {vote}
    </span>
  );
}
