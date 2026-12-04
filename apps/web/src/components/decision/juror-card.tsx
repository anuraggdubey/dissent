"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { EASE } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Hash } from "@/components/ui/hash";
import { cn } from "@/lib/cn";
import type { JurorVote } from "@/lib/types";

export type Stage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const FLAG_TEXT: Record<string, string> = {
  wipe_key: "Wipe key",
  thin_pool: "Thin pool",
  unverified_source: "Unverified source",
  injection_attempt: "Injection attempt",
  schedule_mismatch: "Schedule mismatch",
};

export function JurorCard({ v, stage, dissent }: { v: JurorVote; stage: Stage; dissent: boolean }) {
  const revealed = stage >= 4;
  const showDissent = dissent && revealed;
  const short = v.juror.split(".")[0]!;

  return (
    <motion.article
      layout
      transition={{ duration: 0.45, ease: EASE }}
      className={cn(
        "panel flex flex-col p-4 transition-colors duration-500 sm:p-5",
        revealed && (showDissent ? "tint-warn" : v.vote === "yes" ? "tint-allow" : "tint-block"),
      )}
      aria-label={`${short} juror`}
    >
      <header className="flex items-center justify-between gap-3">
        <Link href={`/juror/${v.juror}`} className="flex min-w-0 items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-[13px] font-medium uppercase">{short[0]}</span>
          <span className="truncate text-[15px] font-medium capitalize tracking-[-0.02em]">{short}</span>
        </Link>
        <AnimatePresence mode="wait" initial={false}>
          {showDissent ? (
            <motion.span key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Badge tone="warn">Dissent</Badge>
            </motion.span>
          ) : (
            <motion.span key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="cap shrink-0">
              {stage < 2 ? "Idle" : stage === 2 ? "Working" : stage === 3 ? "Sealed" : "Revealed"}
            </motion.span>
          )}
        </AnimatePresence>
      </header>

      <div className="relative mt-4 flex-1 sm:min-h-[8.5rem]">
        <AnimatePresence mode="wait" initial={false}>
          {stage < 2 && (
            <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="cap pt-12 text-center">
              Waiting for the proposal
            </motion.p>
          )}

          {stage === 2 && (
            <motion.ul key="inv" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2.5 pt-1">
              {["Reading the proposal from HCS", "Fetching its own evidence", "Checking the ENS rules", "Asking its model"].map((line, i) => (
                <motion.li key={line} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.35 }} className="flex items-center gap-2.5 text-[14px] text-muted">
                  <span className={cn("size-1.5 rounded-full bg-accent", i === 3 && "blink")} aria-hidden />
                  {line}
                </motion.li>
              ))}
            </motion.ul>
          )}

          {stage === 3 && (
            <motion.div key="sealed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3 pt-8 text-center">
              <p className="text-[15px] font-medium">Vote sealed</p>
              <Hash value={v.commit} label="commit hash" className="justify-center" />
              <p className="cap">HCS message {v.commitSeq}</p>
            </motion.div>
          )}

          {revealed && (
            <motion.div key="reveal" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="space-y-5">
              <div className="flex items-end justify-between gap-3">
                <span className={cn("text-[1.5rem] font-medium tracking-[-0.03em] capitalize", showDissent ? "text-warn" : v.vote === "yes" ? "text-allow" : "text-block")}>{v.vote}</span>
                <span className="cap pb-1">{Math.round(v.confidence * 100)}% sure</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-fg/10" aria-hidden>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${v.confidence * 100}%` }}
                  transition={{ duration: 0.9, ease: EASE, delay: 0.2 }}
                  className={cn("h-full rounded-full", v.vote === "yes" ? "bg-allow" : "bg-block")}
                />
              </div>
              <ul className="space-y-2.5">
                {v.reasons.map((r, i) => (
                  <motion.li key={r} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 + i * 0.08 }} className="text-[14px] leading-snug text-fg/85">
                    {r}
                  </motion.li>
                ))}
              </ul>
              {v.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {v.flags.map((f, i) => (
                    <motion.span key={f} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45 + i * 0.07 }}>
                      <Badge tone="block">{FLAG_TEXT[f] ?? f}</Badge>
                    </motion.span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-4 h-5">
        {stage >= 5 && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className={cn("flex items-center gap-1.5 text-[13px] font-medium", v.signed ? "text-allow" : "text-faint")}>
            {v.signed ? (
              <>
                <Check className="size-3.5" aria-hidden /> Signed the schedule
              </>
            ) : v.vote === "no" ? (
              "Voted no, did not sign"
            ) : (
              "Did not sign"
            )}
          </motion.p>
        )}
      </div>
    </motion.article>
  );
}
