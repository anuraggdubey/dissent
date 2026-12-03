"use client";

import { AnimatePresence, motion } from "motion/react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

export function SignatureMeter({ count, needed = 2, total = 3, active }: { count: number; needed?: number; total?: number; active: boolean }) {
  const shown = active ? count : 0;
  const reached = shown >= needed;

  return (
    <div className="flex items-center gap-6 rounded-3xl border border-line bg-surface px-6 py-5 shadow-soft">
      <div className="flex items-center gap-2.5" role="img" aria-label={`${shown} of ${needed} signatures`}>
        {Array.from({ length: total }).map((_, i) => (
          <motion.span
            key={i}
            className={cn("grid size-10 place-items-center rounded-full border text-[13px] font-medium", i < needed ? "border-line-strong" : "border-dashed border-line")}
            animate={{
              backgroundColor: shown > i ? "var(--allow)" : "rgba(0,0,0,0)",
              borderColor: shown > i ? "var(--allow)" : undefined,
              color: shown > i ? "var(--surface)" : "var(--faint)",
              scale: shown > i ? [1, 1.2, 1] : 1,
            }}
            transition={{ duration: 0.5, delay: i * 0.1, ease: EASE }}
          >
            {i + 1}
          </motion.span>
        ))}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.12em] text-faint">Signatures</p>
        <div className="h-9 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={shown}
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -30, opacity: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className={cn("display text-3xl", reached ? "text-allow" : "text-fg")}
            >
              {shown}
              <span className="text-lg text-faint"> / {needed} needed</span>
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
