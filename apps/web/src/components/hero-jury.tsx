"use client";

import { Lock } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

const jurors = [
  { name: "Chain", vote: "yes" as const },
  { name: "Source", vote: "no" as const },
  { name: "Skeptic", vote: "yes" as const },
];

/** A looping miniature of one decision: sealed, revealed, signed. Decorative. */
export function HeroJury() {
  const [phase, setPhase] = useState(0); // 0 sealed, 1 revealed, 2 signed
  useEffect(() => {
    const id = setInterval(() => setPhase((p) => (p + 1) % 4), 2200);
    return () => clearInterval(id);
  }, []);
  const revealed = phase >= 1 && phase < 4;
  const signed = phase >= 2 && phase < 4 ? 2 : 0;

  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="absolute -inset-6 rounded-[2rem] bg-accent/10 blur-3xl" />
      <div className="relative rounded-3xl border border-line bg-surface/90 p-5 shadow-2xl backdrop-blur">
        <div className="mb-4 flex items-center justify-between text-xs">
          <span className="font-mono uppercase tracking-widest text-muted">Proposal · swap 5,000 DUSD</span>
          <span className="rounded-full border border-line px-2 py-0.5 text-muted">HCS #{120 + phase}</span>
        </div>
        <div className="grid gap-3">
          {jurors.map((j, i) => (
            <div key={j.name} className="flex items-center gap-3 rounded-xl border border-line bg-raised/70 px-4 py-3">
              <span className="grid size-9 place-items-center rounded-full bg-canvas font-serif text-sm">{j.name[0]}</span>
              <span className="flex-1 text-sm font-medium">{j.name} juror</span>
              <div className="relative h-7 w-24">
                <motion.div
                  className="absolute inset-0 flex items-center justify-center gap-1.5 rounded-md border border-line bg-canvas font-mono text-[10px] text-muted"
                  animate={{ opacity: revealed ? 0 : 1, rotateX: revealed ? 90 : 0 }}
                  transition={{ duration: 0.4, delay: i * 0.12 }}
                >
                  <Lock className="size-3" /> sealed
                </motion.div>
                <motion.div
                  className={cn(
                    "absolute inset-0 flex items-center justify-center rounded-md text-xs font-semibold uppercase tracking-wider",
                    j.vote === "yes" ? "bg-allow-soft text-allow" : "bg-block-soft text-block",
                  )}
                  animate={{ opacity: revealed ? 1 : 0, rotateX: revealed ? 0 : -90 }}
                  transition={{ duration: 0.4, delay: 0.1 + i * 0.12 }}
                >
                  {j.vote}
                </motion.div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-line px-4 py-3">
          <span className="text-sm text-muted">Signatures</span>
          <div className="flex items-center gap-2">
            {[0, 1].map((n) => (
              <motion.span key={n} className="size-3 rounded-full border border-line" animate={{ backgroundColor: signed > n ? "var(--allow)" : "transparent" }} />
            ))}
            <motion.span key={signed} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cn("tabular w-24 text-right text-sm font-semibold", signed === 2 ? "text-allow" : "text-muted")}>
              {signed === 2 ? "ALLOWED" : `${signed} of 2`}
            </motion.span>
          </div>
        </div>
      </div>
    </div>
  );
}
