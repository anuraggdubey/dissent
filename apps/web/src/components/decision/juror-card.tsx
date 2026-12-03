"use client";

import { Loader2, Lock, PenLine, ShieldOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { EnsAvatar } from "@/components/chain/ens-name";
import { VoteChip } from "@/components/chain/vote-chip";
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
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border bg-surface/90 p-5 transition-colors",
        showDissent ? "border-warn/60 shadow-[0_0_0_1px_var(--warn)_inset]" : "border-line",
        revealed && !showDissent && (v.vote === "yes" ? "border-allow/30" : "border-block/30"),
      )}
      aria-label={`${short} juror`}
    >
      <header className="flex items-center gap-3">
        <EnsAvatar name={v.juror} size={36} />
        <div className="min-w-0 flex-1">
          <Link href={`/juror/${v.juror}`} className="block truncate font-medium hover:text-accent">
            {short}
          </Link>
          <p className="truncate font-mono text-xs text-muted">{v.juror}</p>
        </div>
        {showDissent && (
          <Badge tone="warn" className="shrink-0">
            Dissent
          </Badge>
        )}
      </header>

      <div className="mt-5 min-h-[7.5rem]">
        <AnimatePresence mode="wait" initial={false}>
          {stage < 2 && (
            <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pt-8 text-center text-sm text-muted">
              Waiting for the proposal
            </motion.p>
          )}
          {stage === 2 && (
            <motion.div key="inv" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3 pt-6 text-sm text-muted">
              <Loader2 className="size-6 animate-spin text-accent" aria-hidden />
              Fetching its own evidence…
            </motion.div>
          )}
          {stage === 3 && (
            <motion.div key="sealed" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, rotateX: 80 }} className="space-y-3 pt-2 text-center">
              <motion.div initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 18 }} className="mx-auto grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
                <Lock className="size-5" aria-hidden />
              </motion.div>
              <p className="text-sm font-medium">Commit sealed</p>
              <Hash value={v.commit} label="commit hash" className="mx-auto" />
              <p className="font-mono text-[11px] text-muted">HCS #{v.commitSeq}</p>
            </motion.div>
          )}
          {revealed && (
            <motion.div key="reveal" initial={{ opacity: 0, rotateX: -80 }} animate={{ opacity: 1, rotateX: 0 }} transition={{ type: "spring", stiffness: 160, damping: 16 }} className="space-y-3">
              <div className="flex items-center justify-between">
                <VoteChip vote={v.vote} className="text-sm" />
                <span className="tabular text-sm text-muted">{Math.round(v.confidence * 100)}% sure</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
                <motion.div initial={{ width: 0 }} animate={{ width: `${v.confidence * 100}%` }} transition={{ duration: 0.8 }} className={cn("h-full rounded-full", v.vote === "yes" ? "bg-allow" : "bg-block")} />
              </div>
              <ul className="space-y-1.5 text-sm leading-snug text-muted">
                {v.reasons.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-muted" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
              {v.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {v.flags.map((f) => (
                    <Badge key={f} tone="block" className="font-mono text-[11px]">
                      {f}
                    </Badge>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {stage >= 5 && (
        <motion.footer initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 border-t border-line pt-3 text-xs">
          {v.signed ? (
            <span className="flex items-center gap-1.5 font-medium text-allow">
              <PenLine className="size-3.5" aria-hidden /> Signed the schedule
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-muted">
              <ShieldOff className="size-3.5" aria-hidden /> {v.vote === "no" ? "Voted no, did not sign" : "Did not sign"}
            </span>
          )}
        </motion.footer>
      )}
    </motion.article>
  );
}
