import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";

export function VoteChip({ vote, className }: { vote: "yes" | "no"; className?: string }) {
  const yes = vote === "yes";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold uppercase tracking-wider",
        yes ? "bg-allow-soft text-allow" : "bg-block-soft text-block",
        className,
      )}
    >
      {yes ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
      {vote}
    </span>
  );
}
