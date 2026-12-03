import { cn } from "@/lib/cn";

/** Three bars: two tall (the quorum) and one short (the dissent). */
export function Mark({ className }: { className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-[0.6rem] bg-fg text-canvas", className)} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-[62%]" fill="none">
        <rect x="4" y="6" width="3.6" height="12" rx="1.8" fill="currentColor" />
        <rect x="10.2" y="6" width="3.6" height="12" rx="1.8" fill="currentColor" />
        <rect x="16.4" y="11" width="3.6" height="7" rx="1.8" fill="currentColor" opacity="0.4" />
      </svg>
    </span>
  );
}
