"use client";

import { AnimatePresence, motion } from "motion/react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

export function SignatureMeter({ count, needed = 2, total = 3, active }: { count: number; needed?: number; total?: number; active: boolean }) {
  const shown = active ? count : 0;
  const reached = shown >= needed;

  return (
    <div className="panel flex items-center justify-between gap-6 rounded-xl px-5 py-4">
      <div className="flex items-baseline gap-4">
        <span className="label">signatures</span>
        <div className="h-9 w-32 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={shown}
              initial={{ y: 32, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -32, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className={cn("display text-[2rem]", reached ? "text-allow" : "text-fg")}
            >
              {shown}
              <span className="text-faint"> / {needed}</span>
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      <div className="flex flex-1 items-center gap-1.5" role="img" aria-label={`${shown} of ${needed} signatures`}>
        {Array.from({ length: total }).map((_, i) => (
          <motion.span
            key={i}
            className={cn("h-1 flex-1 rounded-full", i < needed ? "bg-line-strong" : "bg-line")}
            animate={{ backgroundColor: shown > i ? "var(--allow)" : undefined }}
            transition={{ duration: 0.4, delay: i * 0.1, ease: EASE }}
          />
        ))}
      </div>
    </div>
  );
}
