"use client";

import { Eye, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

const steps = [
  { icon: Sparkles, title: "The agent proposes", body: "A trading agent reads prices and news, then proposes one move. It holds no key to the vault, so it can only ask." },
  { icon: Eye, title: "Three jurors investigate", body: "Each juror fetches its own evidence, runs a different company's model, and posts a sealed commit to Hedera before anyone reveals." },
  { icon: KeyRound, title: "Two signatures move money", body: "The vault's key is a 2-of-3 threshold over the juror keys. One yes is never enough, and Hedera enforces it, not our code." },
  { icon: ShieldCheck, title: "Anyone can re-verify", body: "Replay the decision in your browser from the mirror node. Edit a row in our database and that line turns red." },
];

/** The four steps, with a line that fills as you scroll past them. */
export function StepsScroll() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 72%", "end 60%"] });
  const height = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <ol ref={ref} className="relative ml-1 sm:ml-0">
      <div className="absolute left-5 top-2 h-[calc(100%-1rem)] w-px bg-line sm:left-7" aria-hidden />
      <motion.div style={{ height }} className="absolute left-5 top-2 w-px origin-top bg-gradient-to-b from-accent to-accent-2 sm:left-7" aria-hidden />

      {steps.map((s, i) => (
        <motion.li
          key={s.title}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-20% 0px -10% 0px" }}
          transition={{ duration: 0.7, ease: EASE }}
          className={cn("relative grid grid-cols-[2.5rem_1fr] gap-5 pb-14 sm:grid-cols-[3.5rem_1fr] sm:gap-8", i === steps.length - 1 && "pb-0")}
        >
          <div className="relative z-10 flex justify-center pt-1">
            <span className="grid size-10 place-items-center rounded-2xl border border-line bg-surface text-accent shadow-soft sm:size-11">
              <s.icon className="size-4.5" aria-hidden />
            </span>
          </div>
          <div className="pt-1.5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-[11px] text-faint">0{i + 1}</span>
              <h3 className="headline text-xl sm:text-2xl">{s.title}</h3>
            </div>
            <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{s.body}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
