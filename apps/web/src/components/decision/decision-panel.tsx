"use client";

import { Ban, CheckCircle2, ExternalLink, FileSearch, Gavel, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { OwnerOverride } from "@/components/owner-override";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { Decision } from "@/lib/types";
import { JurorCard, type Stage } from "./juror-card";
import { SignatureMeter } from "./signature-meter";

const STEPS = ["Proposal", "Evidence", "Commits", "Reveals", "Signatures", "Result"];
const DURATIONS = [900, 1700, 1700, 2200, 2000];

export function DecisionPanel({ decision, autoplay }: { decision: Decision; autoplay: boolean }) {
  const jury = decision.votes.length > 0;
  const final: Stage = 6;
  const [stage, setStage] = useState<Stage>(autoplay && jury ? 0 : final);
  const [run, setRun] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const play = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStage(1);
    let at = 0;
    for (let s = 2; s <= 6; s++) {
      at += DURATIONS[s - 2]!;
      timers.current.push(setTimeout(() => setStage(s as Stage), at));
    }
  }, []);

  useEffect(() => {
    if (autoplay && jury) {
      play();
    }
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, [autoplay, jury, play, run]);

  const yes = decision.votes.filter((v) => v.vote === "yes").length;
  const majority = yes >= 2 ? "yes" : "no";
  const sigs = stage >= 5 ? decision.signatures : 0;
  const allowed = decision.status === "allowed" || decision.status === "overridden";
  const done = stage >= 6;

  return (
    <div className="space-y-8">
      {jury && (
        <>
          <ol className="flex flex-wrap items-center gap-x-1 gap-y-2" aria-label="Progress">
            {STEPS.map((s, i) => {
              const state = stage > i ? "done" : stage === i ? "active" : "todo";
              return (
                <li key={s} className="flex items-center gap-1">
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      state === "done" && "bg-accent-soft text-accent",
                      state === "active" && "bg-accent text-canvas",
                      state === "todo" && "text-muted",
                    )}
                    aria-current={state === "active" ? "step" : undefined}
                  >
                    {s}
                  </span>
                  {i < STEPS.length - 1 && <span className="text-line" aria-hidden>/</span>}
                </li>
              );
            })}
            <li className="ml-auto">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRun((r) => r + 1);
                  play();
                }}
              >
                <RotateCcw className="size-3.5" aria-hidden /> Replay animation
              </Button>
            </li>
          </ol>

          <div className="grid gap-4 md:grid-cols-3">
            {decision.votes.map((v) => (
              <JurorCard key={v.juror} v={v} stage={stage} dissent={v.vote !== majority} />
            ))}
          </div>

          <SignatureMeter count={sigs} active={stage >= 5} />
        </>
      )}

      <AnimatePresence>
        {done && (
          <motion.section
            key="verdict"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 140, damping: 18 }}
            aria-live="polite"
            className={cn(
              "overflow-hidden rounded-3xl border p-8 sm:p-10",
              allowed ? "border-allow/40 bg-allow-soft" : decision.status === "petty" ? "border-line bg-raised" : "border-block/40 bg-block-soft",
            )}
          >
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                {allowed ? <CheckCircle2 className="size-14 shrink-0 text-allow" aria-hidden /> : decision.status === "petty" ? <Gavel className="size-14 shrink-0 text-muted" aria-hidden /> : <Ban className="size-14 shrink-0 text-block" aria-hidden />}
                <div>
                  <p className={cn("font-serif text-5xl tracking-tight sm:text-6xl", allowed ? "text-allow" : decision.status === "petty" ? "text-fg" : "text-block")}>
                    {allowed ? "ALLOWED" : decision.status === "petty" ? "PETTY CASH" : "BLOCKED"}
                  </p>
                  <p className="mt-1 text-sm text-fg/80">
                    {decision.status === "petty"
                      ? "Under the ENS pettyCap: no jury needed."
                      : allowed
                        ? `${decision.signatures} of 3 jurors signed. Hedera executed the swap from the vault.`
                        : `${decision.signatures} signature${decision.signatures === 1 ? "" : "s"}, two needed. The scheduled transaction never executed.`}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-start gap-2 text-sm sm:items-end">
                {decision.executedTx && (
                  <span className="flex items-center gap-2">
                    Swap <HashScanLink kind="transaction" id={decision.executedTx} />
                  </span>
                )}
                {decision.scheduleId !== "n/a" && (
                  <span className="flex items-center gap-2">
                    Schedule <HashScanLink kind="schedule" id={decision.scheduleId} />
                  </span>
                )}
              </div>
            </div>
            {decision.note && <p className="mt-6 max-w-3xl border-t border-current/15 pt-5 text-sm leading-relaxed text-fg/80">{decision.note}</p>}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/replay/${decision.id}`} variant="secondary">
            <FileSearch className="size-4" aria-hidden /> Verify in replay
          </ButtonLink>
          <ButtonLink href={`https://hashscan.io/testnet/topic/0.0.11716767`} external variant="ghost">
            Sealed record <ExternalLink className="size-3.5" aria-hidden />
          </ButtonLink>
        </div>
        <OwnerOverride decisionId={decision.id} status={decision.status} />
      </div>

      <p className="text-xs text-muted">
        Jurors never see the agent's reasoning, only structured fields. <Link href="/replay/d-91e0d5" className="text-accent underline-offset-4 hover:underline">How is this verified?</Link>
      </p>
    </div>
  );
}
