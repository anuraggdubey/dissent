"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

export function SignatureMeter({ count, needed = 2, total = 3, active }: { count: number; needed?: number; total?: number; active: boolean }) {
  const shown = active ? count : 0;
  const reached = shown >= needed;

  return (
    <div className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="cap">Signatures</p>
        <p className="mt-1 text-[1.5rem] font-medium tracking-[-0.03em]" aria-live="polite">
          <span className={reached ? "text-allow" : undefined}>{shown}</span> of {total}
        </p>
        <p className="text-[13px] text-muted">{needed} needed to move money</p>
      </div>

      <div className="flex items-center gap-3" role="img" aria-label={`${shown} of ${total} signatures`}>
        {Array.from({ length: total }).map((_, i) => {
          const on = shown > i;
          return (
            <motion.span
              key={i}
              animate={{ scale: on ? 1 : 0.92 }}
              transition={{ duration: 0.4, delay: i * 0.1, ease: EASE }}
              className={cn("grid size-9 place-items-center rounded-full border transition-colors duration-500", on ? "border-allow bg-allow text-canvas" : "border-line-strong text-faint")}
            >
              {on ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <span className="text-[14px] tabular-nums">{i + 1}</span>}
            </motion.span>
          );
        })}
      </div>
    </div>
  );
}
