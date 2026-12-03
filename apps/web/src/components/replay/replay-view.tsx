"use client";

import { CheckCircle2, Loader2, Pencil, PencilLine, ShieldAlert, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { EASE } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Hash } from "@/components/ui/hash";
import { cn } from "@/lib/cn";
import type { Decision, ReplayEvent } from "@/lib/types";

type RowState = "waiting" | "checking" | "match" | "edited";

const typeLabel: Record<ReplayEvent["type"], string> = {
  proposal: "Proposal",
  evidence_hash: "Evidence",
  commit: "Commit",
  reveal: "Reveal",
  signature: "Signature",
  result: "Result",
};

export function ReplayView({ decision, events }: { decision: Decision; events: ReplayEvent[] }) {
  const [tamper, setTamper] = useState(false);
  const [progress, setProgress] = useState(0);
  const [runId, setRunId] = useState(0);

  // Tampering rewrites one revealed vote in the database copy, which is what the real check catches.
  const tamperedIndex = events.findIndex((e) => e.type === "reveal");
  const rows = events.map((e, i) => (tamper && i === tamperedIndex ? { ...e, dbHash: e.hash.replace(/^.{6}/, "ffffff") } : e));

  useEffect(() => {
    setProgress(0);
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= rows.length) {
          clearInterval(id);
          return p;
        }
        return p + 1;
      });
    }, 320);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, tamper, events.length]);

  const stateOf = (i: number): RowState =>
    i >= progress ? (i === progress ? "checking" : "waiting") : rows[i]!.hash === rows[i]!.dbHash ? "match" : "edited";
  const checked = Math.min(progress, rows.length);
  const bad = rows.slice(0, checked).filter((r) => r.hash !== r.dbHash).length;
  const finished = progress >= rows.length;
  const pct = Math.round((checked / rows.length) * 100);

  return (
    <div className="space-y-5">
      <Card className={cn("overflow-hidden transition-colors duration-500", finished && (bad ? "border-block/40" : "border-allow/35"))}>
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <motion.span
              key={finished ? (bad ? "bad" : "ok") : "load"}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 16 }}
              className="shrink-0"
            >
              {!finished ? (
                <Loader2 className="size-9 animate-spin text-accent" aria-hidden />
              ) : bad ? (
                <ShieldAlert className="size-9 text-block" aria-hidden />
              ) : (
                <ShieldCheck className="size-9 text-allow" aria-hidden />
              )}
            </motion.span>
            <div aria-live="polite">
              <p className="headline text-lg">
                {!finished ? "Recomputing from the mirror node…" : bad ? `${bad} line${bad > 1 ? "s were" : " was"} edited` : "Every line matches Hedera"}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                <span className="tabular">
                  {checked} of {rows.length} messages checked
                </span>
                · topic <HashScanLink kind="topic" id="0.0.11716767" />
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant={tamper ? "danger" : "secondary"} size="sm" onClick={() => setTamper((t) => !t)}>
              <Pencil className="size-3.5" aria-hidden /> {tamper ? "Undo the edit" : "Edit a vote in the database"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRunId((r) => r + 1)}>
              Re-verify
            </Button>
          </div>
        </div>
        <div className="h-0.5 bg-line" aria-hidden>
          <motion.div
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.3, ease: EASE }}
            className={cn("h-full", finished && bad ? "bg-block" : finished ? "bg-allow" : "bg-accent")}
          />
        </div>
      </Card>

      <ol className="space-y-2">
        {rows.map((r, i) => {
          const s = stateOf(i);
          return (
            <motion.li
              key={`${r.seq}-${r.type}-${r.juror ?? ""}`}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: Math.min(i * 0.025, 0.35), ease: EASE }}
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-surface p-4 shadow-soft transition-colors duration-300",
                s === "match" && "border-allow/25",
                s === "edited" && "border-block/50 bg-block-soft",
                s === "checking" && "border-accent/40",
                s === "waiting" && "border-line opacity-55",
              )}
            >
              {s === "checking" && <span className="sweep absolute inset-0" aria-hidden />}
              <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="tabular w-12 font-mono text-[11px] text-faint">#{r.seq}</span>
                <Badge tone={r.type === "result" ? (decision.status === "allowed" ? "allow" : "block") : "neutral"}>{typeLabel[r.type]}</Badge>
                {r.juror && <span className="text-[13px] capitalize text-muted">{r.juror.split(".")[0]}</span>}
                <span className="min-w-0 flex-1 text-[13px]">{r.summary}</span>
                <span className="w-36 shrink-0 text-right text-[11px] font-medium">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={s}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.25 }}
                      className="inline-block"
                    >
                      {s === "waiting" && <span className="text-faint">queued</span>}
                      {s === "checking" && (
                        <span className="inline-flex items-center gap-1.5 text-accent">
                          <Loader2 className="size-3 animate-spin" aria-hidden /> checking
                        </span>
                      )}
                      {s === "match" && (
                        <span className="inline-flex items-center gap-1.5 text-allow">
                          <CheckCircle2 className="size-3" aria-hidden /> matches Hedera
                        </span>
                      )}
                      {s === "edited" && (
                        <span className="inline-flex items-center gap-1.5 text-block">
                          <PencilLine className="size-3" aria-hidden /> edited
                        </span>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>
              <AnimatePresence>
                {(s === "match" || s === "edited") && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="relative grid gap-2 overflow-hidden pt-3 text-xs sm:grid-cols-2"
                  >
                    <p className="flex items-center gap-2">
                      <span className="w-16 text-faint">Hedera</span>
                      <Hash value={r.hash} label="Hedera hash" />
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="w-16 text-faint">Database</span>
                      <Hash value={r.dbHash} label="database hash" className={r.hash !== r.dbHash ? "border-block/40 text-block" : undefined} />
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
