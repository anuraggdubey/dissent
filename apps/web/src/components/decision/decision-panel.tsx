"use client";

import { Ban, CheckCircle2, FileSearch, Gavel, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { EASE } from "@/components/motion/primitives";
import { OwnerOverride } from "@/components/owner-override";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { Decision } from "@/lib/types";
import { JurorCard, type Stage } from "./juror-card";
import { SignatureMeter } from "./signature-meter";

const STEPS = ["Proposal", "Evidence", "Commits", "Reveals", "Signatures", "Result"];
const DURATIONS = [900, 1800, 1800, 2200, 2000];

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
    if (autoplay && jury) play();
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, [autoplay, jury, play, run]);

  const yes = decision.votes.filter((v) => v.vote === "yes").length;
  const majority = yes >= 2 ? "yes" : "no";
  const allowed = decision.status === "allowed" || decision.status === "overridden";
  const done = stage >= 6;

  return (
    <div className="space-y-7">
      {jury && (
        <>
          <ol className="flex flex-wrap items-center gap-1.5" aria-label="Progress">
            {STEPS.map((s, i) => {
              const state = stage > i ? "done" : stage === i ? "active" : "todo";
              return (
                <li key={s}>
                  <span
                    className={cn(
                      "relative inline-block rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors duration-300",
                      state === "done" && "text-accent",
                      state === "active" && "text-canvas",
                      state === "todo" && "text-faint",
                    )}
                    aria-current={state === "active" ? "step" : undefined}
                  >
                    {state === "active" && (
                      <motion.span layoutId="step-pill" className="absolute inset-0 rounded-full bg-fg" transition={{ duration: 0.45, ease: EASE }} />
                    )}
                    {state === "done" && <span className="absolute inset-0 rounded-full bg-accent-soft" />}
                    <span className="relative">{s}</span>
                  </span>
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
                <RotateCcw className="size-3.5" aria-hidden /> Replay
              </Button>
            </li>
          </ol>

          <div className="grid gap-4 md:grid-cols-3">
            {decision.votes.map((v) => (
              <JurorCard key={v.juror} v={v} stage={stage} dissent={v.vote !== majority} />
            ))}
          </div>

          <SignatureMeter count={decision.signatures} active={stage >= 5} />
        </>
      )}

      <AnimatePresence>
        {done && (
          <motion.section
            key="verdict"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 130, damping: 18 }}
            aria-live="polite"
            className={cn(
              "relative overflow-hidden rounded-[2rem] border p-8 sm:p-10",
              allowed ? "border-allow/30 bg-allow-soft" : decision.status === "petty" ? "border-line bg-raised" : "border-block/30 bg-block-soft",
            )}
          >
            <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <motion.span
                  initial={{ scale: 0.4, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 240, damping: 15, delay: 0.1 }}
                  className="shrink-0"
                >
                  {allowed ? (
                    <CheckCircle2 className="size-12 text-allow" aria-hidden />
                  ) : decision.status === "petty" ? (
                    <Gavel className="size-12 text-muted" aria-hidden />
                  ) : (
                    <Ban className="size-12 text-block" aria-hidden />
                  )}
                </motion.span>
                <div>
                  <p className={cn("display text-[clamp(2.5rem,7vw,3.75rem)]", allowed ? "text-allow" : decision.status === "petty" ? "text-fg" : "text-block")}>
                    {allowed ? "ALLOWED" : decision.status === "petty" ? "PETTY CASH" : "BLOCKED"}
                  </p>
                  <p className="mt-1.5 text-[13px] text-fg/70">
                    {decision.status === "petty"
                      ? "Under the ENS pettyCap: no jury needed."
                      : allowed
                        ? `${decision.signatures} of 3 jurors signed. Hedera executed the swap from the vault.`
                        : `${decision.signatures} signature${decision.signatures === 1 ? "" : "s"}, two needed. The scheduled transaction never executed.`}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-start gap-2 text-[13px] sm:items-end">
                {decision.executedTx && (
                  <span className="flex items-center gap-2 text-muted">
                    Swap <HashScanLink kind="transaction" id={decision.executedTx} />
                  </span>
                )}
                {decision.scheduleId !== "n/a" && (
                  <span className="flex items-center gap-2 text-muted">
                    Schedule <HashScanLink kind="schedule" id={decision.scheduleId} />
                  </span>
                )}
              </div>
            </div>
            {decision.note && <p className="mt-7 max-w-3xl border-t border-current/10 pt-5 text-[13px] leading-relaxed text-fg/70">{decision.note}</p>}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2.5">
          <ButtonLink href={`/replay/${decision.id}`} variant="secondary">
            <FileSearch className="size-4" aria-hidden /> Verify in replay
          </ButtonLink>
          <ButtonLink href="https://hashscan.io/testnet/topic/0.0.11716767" external variant="ghost">
            Sealed record
          </ButtonLink>
        </div>
        <OwnerOverride decisionId={decision.id} status={decision.status} />
      </div>

      <p className="text-[12px] text-faint">
        Jurors never see the agent&rsquo;s reasoning, only structured fields.{" "}
        <Link href={`/replay/${decision.id}`} className="text-accent underline-offset-4 hover:underline">
          How is this verified?
        </Link>
      </p>
    </div>
  );
}
