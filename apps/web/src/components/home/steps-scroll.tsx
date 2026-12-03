"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { EASE } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

const steps = [
  { title: "The agent proposes", body: "A trading agent reads prices and news, then proposes one move. It holds no key to the vault, so it can only ask." },
  { title: "Three jurors investigate", body: "Each juror fetches its own evidence, runs a different company's model, and posts a sealed commit to Hedera before anyone reveals." },
  { title: "Two signatures move money", body: "The vault's key is a 2-of-3 threshold over the juror keys. One yes is never enough, and Hedera enforces it, not our code." },
  { title: "Anyone can re-verify", body: "Replay the decision in your browser from the mirror node. Edit a row in our database and that line turns red." },
];

/** The four steps as datasheet rows, with a rule that fills as you scroll past. */
export function StepsScroll() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 65%"] });
  const height = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <ol ref={ref} className="relative border-t border-line">
      <div className="absolute left-0 top-0 h-full w-px bg-line sm:left-[7.5rem]" aria-hidden />
      <motion.div style={{ height }} className="absolute left-0 top-0 w-px origin-top bg-accent sm:left-[7.5rem]" aria-hidden />

      {steps.map((s, i) => (
        <motion.li
          key={s.title}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-20% 0px -10% 0px" }}
          transition={{ duration: 0.7, ease: EASE }}
          className={cn("grid gap-4 border-b border-line py-9 pl-7 sm:grid-cols-[7.5rem_1fr] sm:gap-10 sm:pl-0")}
        >
          <span className="label pt-1.5 sm:pr-10 sm:text-right">step {String(i + 1).padStart(2, "0")}</span>
          <div className="sm:pl-10">
            <h3 className="headline text-[20px] sm:text-[24px]">{s.title}</h3>
            <p className="mt-2.5 max-w-xl text-[14px] leading-relaxed text-muted">{s.body}</p>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}
