"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { EASE } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Hash } from "@/components/ui/hash";
import { cn } from "@/lib/cn";
import type { JurorVote } from "@/lib/types";

export type Stage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function JurorCard({ v, stage, dissent }: { v: JurorVote; stage: Stage; dissent: boolean }) {
  const revealed = stage >= 4;
  const showDissent = dissent && revealed;
  const short = v.juror.split(".")[0];

  return (
    <motion.article
      layout
      transition={{ duration: 0.45, ease: EASE }}
      className={cn(
        "panel relative flex flex-col overflow-hidden rounded-xl transition-colors duration-500",
        stage === 2 && "scanning",
        showDissent && "border-warn/45",
        revealed && !showDissent && (v.vote === "yes" ? "border-allow/25" : "border-block/25"),
      )}
      aria-label={`${short} juror`}
    >
      <header className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <Link href={`/juror/${v.juror}`} className="label text-fg transition hover:text-accent">
          {short}
        </Link>
        <AnimatePresence mode="wait" initial={false}>
          {showDissent ? (
            <motion.span key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Badge tone="warn">dissent</Badge>
            </motion.span>
          ) : (
            <motion.span key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="label">
              {stage < 2 ? "idle" : stage === 2 ? "working" : stage === 3 ? "sealed" : "revealed"}
            </motion.span>
          )}
        </AnimatePresence>
      </header>

      <div className="relative min-h-[10.5rem] flex-1 px-4 py-4">
        <AnimatePresence mode="wait" initial={false}>
          {stage < 2 && (
            <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-10 text-center font-mono text-[11px] text-faint">
              waiting for the proposal
            </motion.p>
          )}

          {stage === 2 && (
            <motion.div key="inv" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2 pt-2">
              {["reading proposal from hcs", "fetching evidence", "checking ens rules", "running model"].map((line, i) => (
                <motion.p
                  key={line}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.35 }}
                  className="font-mono text-[11px] text-muted"
                >
                  <span className="text-accent">›</span> {line}
                  {i === 3 && <span className="blink">_</span>}
                </motion.p>
              ))}
            </motion.div>
          )}

          {stage === 3 && (
            <motion.div key="sealed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3 pt-6 text-center">
              <p className="label">commit sealed</p>
              <Hash value={v.commit} label="commit hash" className="justify-center" />
              <p className="label">hcs #{v.commitSeq}</p>
            </motion.div>
          )}

          {revealed && (
            <motion.div key="reveal" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="space-y-3.5">
              <div className="flex items-baseline justify-between">
                <span className={cn("display text-[2rem] uppercase", v.vote === "yes" ? "text-allow" : "text-block")}>{v.vote}</span>
                <span className="label">{Math.round(v.confidence * 100)}% sure</span>
              </div>
              <div className="h-px bg-line" aria-hidden>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${v.confidence * 100}%` }}
                  transition={{ duration: 0.9, ease: EASE, delay: 0.2 }}
                  className={cn("h-px", v.vote === "yes" ? "bg-allow" : "bg-block")}
                />
              </div>
              <ul className="space-y-1.5">
                {v.reasons.map((r, i) => (
                  <motion.li
                    key={r}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.25 + i * 0.08 }}
                    className="flex gap-2 font-mono text-[11px] leading-relaxed text-muted"
                  >
                    <span className="text-line-strong">·</span>
                    {r}
                  </motion.li>
                ))}
              </ul>
              {v.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {v.flags.map((f, i) => (
                    <motion.span key={f} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 + i * 0.07 }}>
                      <Badge tone="block">{f}</Badge>
                    </motion.span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {stage < 5 && <div className="mt-auto h-9 shrink-0 border-t border-line" aria-hidden />}
      {stage >= 5 && (
        <motion.footer initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="mt-auto h-9 shrink-0 border-t border-line px-4 py-2.5">
          <p className={cn("label", v.signed ? "text-allow" : "text-faint")}>
            {v.signed ? "✓ signed the schedule" : v.vote === "no" ? "voted no · did not sign" : "did not sign"}
          </p>
        </motion.footer>
      )}
    </motion.article>
  );
}
