"use client";

import { Check, Lock, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

const jurors = [
  { name: "chain", vote: "yes" as const, reason: "No privileged keys. Deep pool." },
  { name: "source", vote: "yes" as const, reason: "Poster verified. Two feeds agree." },
  { name: "skeptic", vote: "no" as const, reason: "5% of the vault in one trade." },
];

const PHASES = ["sealed", "revealed", "signed", "done"] as const;

/** A looping miniature of one decision: sealed, revealed, signed, allowed. Decorative. */
export function HeroJury() {
  const [phase, setPhase] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      setPhase(3);
      return;
    }
    const id = setInterval(() => setPhase((p) => (p + 1) % 5), 1900);
    return () => clearInterval(id);
  }, [reduced]);

  const p = Math.min(phase, 3);
  const revealed = p >= 1;
  const signed = p >= 2 ? 2 : 0;
  const done = p >= 3;

  return (
    <div className="relative w-full" aria-hidden>
      <div className="absolute -inset-10 -z-10 rounded-[3rem] bg-gradient-to-br from-accent/18 via-accent-2/10 to-transparent blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1, delay: 0.3, ease: EASE }}
        className="relative overflow-hidden rounded-[2rem] border border-line bg-surface/90 p-5 shadow-float backdrop-blur-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-faint">swap 5,000 DUSD → DLEG</span>
          <span className="rounded-full border border-line bg-raised px-2 py-0.5 font-mono text-[10px] text-muted">HCS #120</span>
        </div>

        <div className="grid gap-2.5">
          {jurors.map((j, i) => (
            <motion.div
              key={j.name}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.5 + i * 0.1, ease: EASE }}
              className={cn(
                "flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors duration-500",
                revealed && j.vote === "no" ? "border-warn/40 bg-warn-soft/40" : "border-line bg-raised/50",
              )}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold uppercase shadow-soft">{j.name[0]}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium capitalize">{j.name}</p>
                <div className="h-3.5 overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={revealed ? "r" : "s"}
                      initial={{ y: 14, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -14, opacity: 0 }}
                      transition={{ duration: 0.4, ease: EASE, delay: revealed ? i * 0.08 : 0 }}
                      className="truncate text-[11px] text-muted"
                    >
                      {revealed ? j.reason : "fetching its own evidence…"}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>

              <div className="relative h-7 w-[4.5rem] shrink-0">
                <motion.div
                  className="absolute inset-0 flex items-center justify-center gap-1 rounded-full border border-line bg-surface font-mono text-[10px] text-faint"
                  animate={{ opacity: revealed ? 0 : 1, rotateX: revealed ? -90 : 0 }}
                  transition={{ duration: 0.45, delay: i * 0.08, ease: EASE }}
                >
                  <Lock className="size-2.5" /> sealed
                </motion.div>
                <motion.div
                  className={cn(
                    "absolute inset-0 flex items-center justify-center gap-1 rounded-full text-[11px] font-semibold uppercase tracking-wide",
                    j.vote === "yes" ? "bg-allow-soft text-allow" : "bg-block-soft text-block",
                  )}
                  initial={{ opacity: 0, rotateX: 90 }}
                  animate={{ opacity: revealed ? 1 : 0, rotateX: revealed ? 0 : 90 }}
                  transition={{ duration: 0.45, delay: 0.08 + i * 0.08, ease: EASE }}
                >
                  {j.vote === "yes" ? <Check className="size-3" /> : <X className="size-3" />}
                  {j.vote}
                </motion.div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-raised/50 px-4 py-3">
          <span className="text-[11px] uppercase tracking-[0.1em] text-faint">signatures</span>
          <div className="flex items-center gap-2.5">
            <div className="flex gap-1.5">
              {[0, 1].map((n) => (
                <motion.span
                  key={n}
                  className="size-2 rounded-full border border-line-strong"
                  animate={{ backgroundColor: signed > n ? "var(--allow)" : "rgba(0,0,0,0)", borderColor: signed > n ? "var(--allow)" : "var(--line-strong)", scale: signed > n ? [1, 1.5, 1] : 1 }}
                  transition={{ duration: 0.4, delay: n * 0.12, ease: EASE }}
                />
              ))}
            </div>
            <div className="h-5 w-[5.5rem] overflow-hidden text-right">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={done ? "done" : signed}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -18, opacity: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className={cn("tabular inline-block text-[13px] font-semibold", done ? "text-allow" : "text-muted")}
                >
                  {done ? "ALLOWED" : `${signed} of 2`}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
