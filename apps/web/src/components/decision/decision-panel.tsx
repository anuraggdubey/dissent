"use client";

import { FileSearch, RotateCcw } from "lucide-react";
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

const STEPS = ["proposal", "evidence", "commits", "reveals", "signatures", "result"];
const DURATIONS = [900, 2000, 1800, 2200, 2000];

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
  const petty = decision.status === "petty";
  const done = stage >= 6;

  return (
    <div className="space-y-6">
      {jury && (
        <>
          <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 border-y border-line py-3" aria-label="Progress">
            {STEPS.map((s, i) => {
              const state = stage > i ? "done" : stage === i ? "active" : "todo";
              return (
                <li key={s} className="flex items-center">
                  <span
                    className={cn(
                      "label px-2.5 py-1 transition-colors duration-300",
                      state === "done" && "text-accent",
                      state === "active" && "text-fg",
                      state === "todo" && "text-line-strong",
                    )}
                    aria-current={state === "active" ? "step" : undefined}
                  >
                    {state === "active" && <span className="mr-1.5 inline-block size-1 rounded-full bg-accent align-middle" />}
                    {s}
                  </span>
                  {i < STEPS.length - 1 && <span className="text-line-strong" aria-hidden>/</span>}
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
                <RotateCcw className="size-3" aria-hidden /> replay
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
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            aria-live="polite"
            className={cn(
              "panel relative overflow-hidden rounded-xl px-7 py-10 sm:px-10 sm:py-14",
              allowed && "border-allow/30",
              !allowed && !petty && "border-block/30",
            )}
          >
            <div
              className={cn(
                "absolute -top-40 left-1/2 size-[32rem] -translate-x-1/2 rounded-full blur-[100px]",
                allowed ? "bg-allow/12" : petty ? "bg-fg/5" : "bg-block/12",
              )}
              aria-hidden
            />
            <div className="relative flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="label mb-4">verdict</p>
                <motion.p
                  initial={{ opacity: 0, letterSpacing: "0.2em" }}
                  animate={{ opacity: 1, letterSpacing: "-0.04em" }}
                  transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}
                  className={cn("display text-[clamp(3rem,11vw,6rem)]", allowed ? "text-allow" : petty ? "text-fg" : "text-block")}
                >
                  {allowed ? "ALLOWED" : petty ? "PETTY CASH" : "BLOCKED"}
                </motion.p>
                <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-muted">
                  {petty
                    ? "Under the ENS pettyCap: no jury needed."
                    : allowed
                      ? `${decision.signatures} of 3 jurors signed. Hedera executed the swap from the vault.`
                      : `${decision.signatures} signature${decision.signatures === 1 ? "" : "s"}, two needed. The scheduled transaction never executed.`}
                </p>
              </div>
              <dl className="shrink-0 space-y-2.5">
                {decision.executedTx && (
                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <dt className="label">swap</dt>
                    <dd>
                      <HashScanLink kind="transaction" id={decision.executedTx} />
                    </dd>
                  </div>
                )}
                {decision.scheduleId !== "n/a" && (
                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <dt className="label">schedule</dt>
                    <dd>
                      <HashScanLink kind="schedule" id={decision.scheduleId} />
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            {decision.note && <p className="relative mt-9 max-w-3xl border-t border-line pt-5 text-[13px] leading-relaxed text-muted">{decision.note}</p>}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/replay/${decision.id}`} variant="secondary" size="sm">
            <FileSearch className="size-3.5" aria-hidden /> verify in replay
          </ButtonLink>
          <ButtonLink href="https://hashscan.io/testnet/topic/0.0.11716767" external variant="ghost" size="sm">
            sealed record
          </ButtonLink>
        </div>
        <OwnerOverride decisionId={decision.id} status={decision.status} />
      </div>

      <p className="label">
        jurors never see the agent&rsquo;s reasoning, only structured fields ·{" "}
        <Link href={`/replay/${decision.id}`} className="text-accent hover:underline">
          how is this verified?
        </Link>
      </p>
    </div>
  );
}
