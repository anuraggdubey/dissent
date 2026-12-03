import { cn } from "@/lib/cn";

/** Three bars: two tall (the quorum) and one short (the dissent). */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("shrink-0", className)} fill="none" aria-hidden>
      <rect x="2.5" y="4" width="4.5" height="16" rx="2.25" fill="currentColor" />
      <rect x="9.75" y="4" width="4.5" height="16" rx="2.25" fill="currentColor" />
      <rect x="17" y="12" width="4.5" height="8" rx="2.25" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
