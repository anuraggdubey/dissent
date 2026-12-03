"use client";

import { Loader2, Lock, PenLine, ShieldOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { EnsAvatar } from "@/components/chain/ens-name";
import { VoteChip } from "@/components/chain/vote-chip";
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
      transition={{ duration: 0.5, ease: EASE }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-3xl border bg-surface p-5 shadow-soft transition-colors duration-500",
        showDissent ? "border-warn/50" : "border-line",
        revealed && !showDissent && (v.vote === "yes" ? "border-allow/25" : "border-block/25"),
      )}
      aria-label={`${short} juror`}
    >
      {stage === 2 && <span className="sweep absolute inset-0" aria-hidden />}

      <header className="relative flex items-center gap-3">
        <EnsAvatar name={v.juror} size={34} />
        <div className="min-w-0 flex-1">
          <Link href={`/juror/${v.juror}`} className="block truncate text-[15px] font-medium capitalize transition hover:text-accent">
            {short}
          </Link>
          <p className="truncate font-mono text-[10px] text-faint">{v.juror}</p>
        </div>
        <AnimatePresence>
          {showDissent && (
            <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: EASE }}>
              <Badge tone="warn">Dissent</Badge>
            </motion.span>
          )}
        </AnimatePresence>
      </header>

      <div className="relative mt-5 min-h-[7.5rem]">
        <AnimatePresence mode="wait" initial={false}>
          {stage < 2 && (
            <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-9 text-center text-[13px] text-faint">
              Waiting for the proposal
            </motion.p>
          )}
          {stage === 2 && (
            <motion.div key="inv" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3 pt-7 text-[13px] text-muted">
              <Loader2 className="size-5 animate-spin text-accent" aria-hidden />
              Fetching its own evidence…
            </motion.div>
          )}
          {stage === 3 && (
            <motion.div
              key="sealed"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, rotateX: 70 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="space-y-3 pt-1 text-center"
            >
              <motion.div
                initial={{ scale: 1.5, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 18 }}
                className="mx-auto grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent"
              >
                <Lock className="size-4.5" aria-hidden />
              </motion.div>
              <p className="text-[13px] font-medium">Commit sealed</p>
              <Hash value={v.commit} label="commit hash" className="mx-auto" />
              <p className="font-mono text-[10px] text-faint">HCS #{v.commitSeq}</p>
            </motion.div>
          )}
          {revealed && (
            <motion.div
              key="reveal"
              initial={{ opacity: 0, rotateX: -70 }}
              animate={{ opacity: 1, rotateX: 0 }}
              transition={{ type: "spring", stiffness: 150, damping: 17 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <VoteChip vote={v.vote} />
                <span className="tabular text-[13px] text-muted">{Math.round(v.confidence * 100)}% sure</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${v.confidence * 100}%` }}
                  transition={{ duration: 1, ease: EASE, delay: 0.2 }}
                  className={cn("h-full rounded-full", v.vote === "yes" ? "bg-allow" : "bg-block")}
                />
              </div>
              <ul className="space-y-1.5 text-[13px] leading-snug text-muted">
                {v.reasons.map((r, i) => (
                  <motion.li
                    key={r}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.25 + i * 0.07 }}
                    className="flex gap-2"
                  >
                    <span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-faint" aria-hidden />
                    {r}
                  </motion.li>
                ))}
              </ul>
              {v.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {v.flags.map((f, i) => (
                    <motion.span key={f} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.45 + i * 0.07 }}>
                      <Badge tone="block" className="font-mono">
                        {f}
                      </Badge>
                    </motion.span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {stage >= 5 && (
        <motion.footer initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="relative mt-4 border-t border-line pt-3.5 text-[11px]">
          {v.signed ? (
            <span className="flex items-center gap-1.5 font-medium text-allow">
              <PenLine className="size-3.5" aria-hidden /> Signed the schedule
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-faint">
              <ShieldOff className="size-3.5" aria-hidden /> {v.vote === "no" ? "Voted no, did not sign" : "Did not sign"}
            </span>
          )}
        </motion.footer>
      )}
    </motion.article>
  );
}
