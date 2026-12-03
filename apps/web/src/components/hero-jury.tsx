"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

const jurors = [
  { name: "chain", vote: "yes" as const, reason: "no privileged keys · deep pool" },
  { name: "source", vote: "yes" as const, reason: "poster verified · 2 feeds agree" },
  { name: "skeptic", vote: "no" as const, reason: "5% of vault in one trade" },
];

/** A looping miniature of one decision, styled as a live terminal readout. */
export function HeroJury() {
  const [phase, setPhase] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      setPhase(3);
      return;
    }
    const id = setInterval(() => setPhase((p) => (p + 1) % 5), 1800);
    return () => clearInterval(id);
  }, [reduced]);

  const p = Math.min(phase, 3);
  const revealed = p >= 1;
  const signed = p >= 2 ? 2 : 0;
  const done = p >= 3;

  return (
    <div className="relative w-full isolate" aria-hidden>
      <div
        className={cn(
          "pointer-events-none absolute -inset-y-16 -left-16 right-0 -z-10 rounded-full blur-[80px] transition-colors duration-1000",
          done ? "bg-allow/12" : "bg-accent/12",
        )}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.35, ease: EASE }}
        className={cn("panel relative overflow-hidden rounded-xl transition-colors duration-700", p === 0 && "scanning")}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="label">decision · d-91e0d5</span>
          <span className="label text-accent">hcs #{120 + p}</span>
        </div>

        <div className="border-b border-line px-4 py-3">
          <p className="font-mono text-[12px] text-muted">
            <span className="text-faint">swap</span> 5,000 DUSD <span className="text-faint">→</span> DLEG
          </p>
        </div>

        <div className="divide-y divide-line">
          {jurors.map((j, i) => (
            <motion.div
              key={j.name}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.55 + i * 0.1 }}
              className="flex items-center gap-3 px-4 py-3"
            >
              <span className="w-[4.5rem] shrink-0 font-mono text-[12px] text-fg">{j.name}</span>
              <div className="h-4 min-w-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={revealed ? "r" : "s"}
                    initial={{ y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -16, opacity: 0 }}
                    transition={{ duration: 0.35, ease: EASE, delay: revealed ? i * 0.08 : 0 }}
                    className="truncate font-mono text-[11px] text-faint"
                  >
                    {revealed ? j.reason : "fetching evidence…"}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="relative h-5 w-14 shrink-0">
                <motion.span
                  className="absolute inset-0 grid place-items-center rounded border border-line font-mono text-[10px] uppercase tracking-[0.1em] text-faint"
                  animate={{ opacity: revealed ? 0 : 1 }}
                  transition={{ duration: 0.3, delay: i * 0.08 }}
                >
                  sealed
                </motion.span>
                <motion.span
                  className={cn(
                    "absolute inset-0 grid place-items-center rounded border font-mono text-[10px] font-semibold uppercase tracking-[0.1em]",
                    j.vote === "yes" ? "border-allow/30 bg-allow-dim text-allow" : "border-block/30 bg-block-dim text-block",
                  )}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: revealed ? 1 : 0 }}
                  transition={{ duration: 0.3, delay: 0.1 + i * 0.08 }}
                >
                  {j.vote}
                </motion.span>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <span className="label">signatures</span>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {[0, 1].map((n) => (
                <motion.span
                  key={n}
                  className="h-1 w-6 rounded-full bg-line"
                  animate={{ backgroundColor: signed > n ? "var(--allow)" : "var(--line)" }}
                  transition={{ duration: 0.35, delay: n * 0.12 }}
                />
              ))}
            </div>
            <div className="h-4 w-[4.5rem] overflow-hidden text-right">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={done ? "done" : signed}
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -16, opacity: 0 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  className={cn("inline-block font-mono text-[11px] font-semibold uppercase tracking-[0.1em]", done ? "text-allow" : "text-faint")}
                >
                  {done ? "allowed" : `${signed} of 2`}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
