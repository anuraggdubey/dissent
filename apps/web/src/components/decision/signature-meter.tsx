"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

export function SignatureMeter({ count, needed = 2, total = 3, active }: { count: number; needed?: number; total?: number; active: boolean }) {
  const reached = active && count >= needed;
  return (
    <div className="flex items-center gap-5 rounded-2xl border border-line bg-surface/90 px-6 py-5">
      <div className="flex items-center gap-2.5" role="img" aria-label={`${active ? count : 0} of ${needed} signatures`}>
        {Array.from({ length: total }).map((_, i) => (
          <motion.span
            key={i}
            className={cn("grid size-11 place-items-center rounded-full border-2 font-serif text-sm", i < needed ? "border-accent/60" : "border-dashed border-line")}
            animate={{
              backgroundColor: active && i < count ? "var(--allow)" : "transparent",
              borderColor: active && i < count ? "var(--allow)" : undefined,
              color: active && i < count ? "var(--canvas)" : "var(--muted)",
              scale: active && i < count ? [1, 1.18, 1] : 1,
            }}
            transition={{ duration: 0.45 }}
          >
            {i + 1}
          </motion.span>
        ))}
      </div>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-muted">Signatures</p>
        <p className={cn("tabular font-serif text-3xl leading-none", reached ? "text-allow" : "text-fg")}>
          {active ? count : 0}
          <span className="text-lg text-muted"> / {needed} needed</span>
        </p>
      </div>
    </div>
  );
}
