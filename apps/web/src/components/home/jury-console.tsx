"use client";

import { MousePointerClick } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

type Vote = "yes" | "no";

interface Juror {
  id: string;
  sees: string;
  reasonYes: string;
  reasonNo: string;
}

const JURORS: Juror[] = [
  { id: "chain", sees: "on-chain facts", reasonYes: "no privileged keys · deep pool", reasonNo: "wipe key found · pool too thin" },
  { id: "source", sees: "who said it", reasonYes: "poster verified · 2 feeds agree", reasonNo: "name does not resolve" },
  { id: "skeptic", sees: "structured fields", reasonYes: "exposure within limits", reasonNo: "1% of vault in one trade" },
];

const START: Vote[] = ["yes", "yes", "no"];

/** The hero centrepiece. Click a juror to flip its vote and watch the vault lock or open. */
export function JuryConsole() {
  const [votes, setVotes] = useState<Vote[]>(START);
  const [touched, setTouched] = useState(false);
  const reduced = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Until someone interacts, flip the skeptic back and forth so the state visibly moves.
  useEffect(() => {
    if (touched || reduced) return;
    const id = setInterval(() => {
      setVotes((v) => [v[0]!, v[1]!, v[2] === "yes" ? "no" : "yes"]);
    }, 3200);
    return () => clearInterval(id);
  }, [touched, reduced]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const yes = votes.filter((v) => v === "yes").length;
  const open = yes >= 2;

  function toggle(i: number) {
    setTouched(true);
    setVotes((v) => v.map((x, n) => (n === i ? (x === "yes" ? "no" : "yes") : x)));
  }

  return (
    <div className="relative">
      {/* State-coloured pool of light under the console. */}
      <motion.div
        aria-hidden
        animate={{ backgroundColor: open ? "color-mix(in oklab, var(--allow) 16%, transparent)" : "color-mix(in oklab, var(--block) 14%, transparent)" }}
        transition={{ duration: 0.7, ease: EASE }}
        className="pointer-events-none absolute inset-x-8 -bottom-6 top-10 -z-10 rounded-[50%] blur-[70px]"
      />

      <div className="plate overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5 sm:px-5">
          <span className="label flex items-center gap-2">
            <span className={cn("size-1.5 rounded-full", open ? "bg-allow" : "bg-block")} aria-hidden />
            live decision console
          </span>
          <span className="label hidden sm:inline">swap 1,000 DUSD → DLEG</span>
          <span className="label flex items-center gap-1.5 text-accent">
            <MousePointerClick className="size-3" aria-hidden />
            click a juror
          </span>
        </div>

        <div className="grid divide-y divide-line lg:grid-cols-[1fr_1fr_1fr_1.15fr] lg:divide-x lg:divide-y-0">
          {JURORS.map((j, i) => {
            const vote = votes[i]!;
            const isYes = vote === "yes";
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => toggle(i)}
                aria-pressed={isYes}
                aria-label={`${j.id} juror votes ${vote}. Click to change.`}
                className="spotlight group relative px-4 py-5 text-left transition-colors hover:bg-raised sm:px-5 sm:py-6"
              >
                <div className="flex items-center justify-between">
                  <span className="label text-fg">{j.id}</span>
                  <span className="label opacity-0 transition-opacity group-hover:opacity-100">flip</span>
                </div>
                <p className="label mt-1">reads {j.sees}</p>

                <div className="mt-5 flex items-end justify-between gap-3">
                  <div className="h-[2.75rem] overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={vote}
                        initial={{ y: "100%", opacity: 0 }}
                        animate={{ y: "0%", opacity: 1 }}
                        exit={{ y: "-100%", opacity: 0 }}
                        transition={{ duration: 0.35, ease: EASE }}
                        className={cn("display inline-block text-[2.5rem] uppercase", isYes ? "text-allow" : "text-block")}
                      >
                        {vote}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                  <span
                    className={cn(
                      "mb-2 size-2 shrink-0 rounded-full transition-colors duration-300",
                      isYes ? "bg-allow" : "bg-block",
                    )}
                    aria-hidden
                  />
                </div>

                <div className="mt-3 h-px bg-line" aria-hidden>
                  <motion.div
                    animate={{ width: isYes ? "100%" : "34%", backgroundColor: isYes ? "var(--allow)" : "var(--block)" }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="h-px"
                  />
                </div>

                <div className="mt-3 h-8 overflow-hidden">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={vote}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="font-mono text-[11px] leading-relaxed text-faint"
                    >
                      {isYes ? j.reasonYes : j.reasonNo}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </button>
            );
          })}

          {/* The vault: the consequence of the three votes. */}
          <div className={cn("relative overflow-hidden px-4 py-5 transition-colors duration-500 sm:px-5 sm:py-6", open ? "bg-allow-dim/40" : "bg-block-dim/40")}>
            <div className="flex items-center justify-between">
              <span className="label text-fg">vault</span>
              <span className="label tabular">{yes} of 3 yes</span>
            </div>
            <p className="label mt-1">threshold 2 of 3</p>

            <div className="mt-5 h-[2.75rem] overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={open ? "open" : "shut"}
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: "0%", opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={{ duration: 0.4, ease: EASE }}
                  className={cn("display inline-block text-[2.5rem] uppercase", open ? "text-allow" : "text-block")}
                >
                  {open ? "open" : "locked"}
                </motion.span>
              </AnimatePresence>
            </div>

            {/* Three bolts; the vault needs two thrown. */}
            <div className="mt-3 flex gap-1.5" aria-hidden>
              {votes.map((v, i) => (
                <motion.span
                  key={i}
                  animate={{ backgroundColor: v === "yes" ? "var(--allow)" : "var(--line-strong)", scaleY: v === "yes" ? 1 : 0.4 }}
                  transition={{ duration: 0.4, delay: i * 0.06, ease: EASE }}
                  className="h-1.5 flex-1 origin-bottom rounded-full"
                />
              ))}
            </div>

            <div className="mt-3 h-8 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={open ? "a" : "b"}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="font-mono text-[11px] leading-relaxed text-faint"
                >
                  {open ? "hedera executes the swap from the vault" : "schedule expires · the money never moves"}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
