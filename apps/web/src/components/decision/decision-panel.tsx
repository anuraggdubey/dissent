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
          <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 rounded-2xl bg-raised px-3 py-2.5" aria-label="Progress">
            {STEPS.map((s, i) => {
              const state = stage > i ? "done" : stage === i ? "active" : "todo";
              return (
                <li key={s} className="flex items-center">
                  <span
                    className={cn(
                      "px-2 py-1 text-[13px] font-medium capitalize transition-colors duration-300",
                      state === "done" && "text-accent",
                      state === "active" && "text-fg",
                      state === "todo" && "text-faint",
                    )}
                    aria-current={state === "active" ? "step" : undefined}
                  >
                    {state === "active" && <span className="mr-1.5 inline-block size-1 rounded-full bg-accent align-middle" />}
                    {s}
                  </span>
                  {i < STEPS.length - 1 && <span className="text-line-strong" aria-hidden>·</span>}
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
            className={cn("panel p-5 sm:p-6", allowed && "tint-allow", !allowed && !petty && "tint-block")}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="cap flex items-center gap-2">
                  <span className={cn("size-2 rounded-full", allowed ? "bg-allow" : petty ? "bg-faint" : "bg-block")} aria-hidden />
                  Verdict
                </p>
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
                  className="mt-2 text-[1.75rem] font-medium tracking-[-0.03em]"
                >
                  {allowed ? "Allowed" : petty ? "Petty cash" : "Blocked"}
                </motion.p>
                <p className="mt-1.5 max-w-xl text-[14px] leading-snug text-muted">
                  {petty
                    ? "Under the ENS pettyCap: no jury needed."
                    : allowed
                      ? `${decision.signatures} of 3 jurors signed. Hedera executed the swap from the vault.`
                      : `${decision.signatures} signature${decision.signatures === 1 ? "" : "s"}, two needed. The scheduled transaction never executed.`}
                </p>
              </div>
              <dl className="grid shrink-0 gap-2 sm:min-w-56">
                {decision.executedTx && (
                  <div className="rounded-xl bg-fg/[0.05] px-3.5 py-2.5">
                    <dt className="cap">Swap transaction</dt>
                    <dd className="mt-1">
                      <HashScanLink kind="transaction" id={decision.executedTx} />
                    </dd>
                  </div>
                )}
                {decision.scheduleId !== "n/a" && (
                  <div className="rounded-xl bg-fg/[0.05] px-3.5 py-2.5">
                    <dt className="cap">Schedule</dt>
                    <dd className="mt-1">
                      <HashScanLink kind="schedule" id={decision.scheduleId} />
                    </dd>
                  </div>
                )}
              </dl>
            </div>
            {decision.note && <p className="mt-5 max-w-3xl border-t border-fg/10 pt-4 text-[13px] leading-relaxed text-muted">{decision.note}</p>}
          </motion.section>
        )}
      </AnimatePresence>

      {decision.evm && (
        <div className="panel p-5">
          <p className="cap">Sepolia treasury (Bloxchain)</p>
          <p className="mt-1 text-[14px] text-muted">
            The same decision also gated a transfer of {decision.evm.amount} mUSDC. {decision.evm.settled ? `The jury relay ${decision.evm.settled.action === "approve" ? "approved" : "cancelled"} it from the sealed votes.` : "Bloxchain is holding it until the relay settles."}
          </p>
          <dl className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-fg/[0.05] px-3.5 py-2.5">
              <dt className="cap">Request #{decision.evm.requestId}</dt>
              <dd className="mt-1 break-all font-mono text-[11px]">
                <a className="text-accent hover:underline" href={`https://sepolia.etherscan.io/tx/${decision.evm.requestTx}`} target="_blank" rel="noreferrer noopener">
                  {decision.evm.requestTx}
                </a>
              </dd>
            </div>
            {decision.evm.settled && (
              <div className="rounded-xl bg-fg/[0.05] px-3.5 py-2.5">
                <dt className="cap">{decision.evm.settled.action === "approve" ? "Approved" : "Cancelled"} by the relay</dt>
                <dd className="mt-1 break-all font-mono text-[11px]">
                  <a className="text-accent hover:underline" href={`https://sepolia.etherscan.io/tx/${decision.evm.settled.tx}`} target="_blank" rel="noreferrer noopener">
                    {decision.evm.settled.tx}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/replay/${decision.id}`} variant="secondary" size="sm">
            <FileSearch className="size-3.5" aria-hidden /> verify in replay
          </ButtonLink>
          <ButtonLink href={`https://hashscan.io/testnet/topic/${decision.topic ?? ""}`} external variant="ghost" size="sm">
            sealed record
          </ButtonLink>
        </div>
        <OwnerOverride decisionId={decision.id} status={decision.status} />
      </div>

      <p className="text-[13px] text-faint">
        Jurors never see the agent&rsquo;s reasoning, only structured fields ·{" "}
        <Link href={`/replay/${decision.id}`} className="text-accent hover:underline">
          How is this verified?
        </Link>
      </p>
    </div>
  );
}
