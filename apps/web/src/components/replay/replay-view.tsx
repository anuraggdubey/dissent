"use client";

import { CheckCircle2, Loader2, PencilLine, ShieldAlert, ShieldCheck, Pencil } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { HashScanLink } from "@/components/chain/hashscan-link";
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
  const [progress, setProgress] = useState(0); // how many rows have been checked
  const [runId, setRunId] = useState(0);

  // The database copy. Tampering rewrites one vote in the database, exactly what the real check catches.
  const tamperedIndex = events.findIndex((e) => e.type === "reveal");
  const rows = events.map((e, i) => (tamper && i === tamperedIndex ? { ...e, dbHash: e.hash.replace(/^.{6}/, "ffffff"), summary: e.summary } : e));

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
    }, 380);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, tamper, events.length]);

  const stateOf = (i: number): RowState => (i >= progress ? (i === progress ? "checking" : "waiting") : rows[i]!.hash === rows[i]!.dbHash ? "match" : "edited");
  const checked = Math.min(progress, rows.length);
  const bad = rows.slice(0, checked).filter((r) => r.hash !== r.dbHash).length;
  const finished = progress >= rows.length;

  return (
    <div className="space-y-6">
      <Card className={cn("flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between", finished && (bad ? "border-block/50" : "border-allow/40"))}>
        <div className="flex items-center gap-4">
          {!finished ? (
            <Loader2 className="size-9 animate-spin text-accent" aria-hidden />
          ) : bad ? (
            <ShieldAlert className="size-9 text-block" aria-hidden />
          ) : (
            <ShieldCheck className="size-9 text-allow" aria-hidden />
          )}
          <div aria-live="polite">
            <p className="font-serif text-xl">
              {!finished ? "Recomputing from the mirror node…" : bad ? `${bad} line${bad > 1 ? "s were" : " was"} edited` : "Every line matches Hedera"}
            </p>
            <p className="text-sm text-muted">
              {checked} of {rows.length} messages checked · topic <HashScanLink kind="topic" id="0.0.11716767" />
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant={tamper ? "danger" : "secondary"} size="sm" onClick={() => setTamper((t) => !t)}>
            <Pencil className="size-3.5" aria-hidden /> {tamper ? "Undo the edit" : "Edit a vote in the database"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setRunId((r) => r + 1)}>
            Re-verify
          </Button>
        </div>
      </Card>

      <ol className="space-y-2.5">
        {rows.map((r, i) => {
          const s = stateOf(i);
          return (
            <motion.li
              key={`${r.seq}-${r.type}-${r.juror ?? ""}`}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.4) }}
              className={cn(
                "rounded-xl border bg-surface/90 p-4 transition-colors",
                s === "match" && "border-allow/30",
                s === "edited" && "border-block/60 bg-block-soft",
                (s === "waiting" || s === "checking") && "border-line",
              )}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="tabular w-14 font-mono text-xs text-muted">#{r.seq}</span>
                <Badge tone={r.type === "result" ? (decision.status === "allowed" ? "allow" : "block") : "neutral"}>{typeLabel[r.type]}</Badge>
                {r.juror && <span className="text-sm text-muted">{r.juror.split(".")[0]}</span>}
                <span className="min-w-0 flex-1 text-sm">{r.summary}</span>
                <span className="w-40 text-right text-xs font-medium">
                  {s === "waiting" && <span className="text-muted">queued</span>}
                  {s === "checking" && (
                    <span className="inline-flex items-center gap-1.5 text-accent">
                      <Loader2 className="size-3.5 animate-spin" aria-hidden /> checking
                    </span>
                  )}
                  {s === "match" && (
                    <span className="inline-flex items-center gap-1.5 text-allow">
                      <CheckCircle2 className="size-3.5" aria-hidden /> matches Hedera
                    </span>
                  )}
                  {s === "edited" && (
                    <span className="inline-flex items-center gap-1.5 text-block">
                      <PencilLine className="size-3.5" aria-hidden /> edited
                    </span>
                  )}
                </span>
              </div>
              {(s === "match" || s === "edited") && (
                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <p className="flex items-center gap-2">
                    <span className="w-16 text-muted">Hedera</span>
                    <Hash value={r.hash} label="Hedera hash" />
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="w-16 text-muted">Database</span>
                    <Hash value={r.dbHash} label="database hash" className={r.hash !== r.dbHash ? "border-block/50 text-block" : undefined} />
                  </p>
                </div>
              )}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
