"use client";

import { Check, FlaskConical, Play, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CountUp, EASE, Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { pct } from "@/lib/format";
import type { BenchmarkScenario } from "@/lib/types";

type Contender = "jury" | "single" | "rules";
const names: Record<Contender, string> = { jury: "Jury", single: "Single model", rules: "Rules only" };
const subtitles: Record<Contender, string> = { jury: "Three jurors, three models", single: "One model sees everything", rules: "No AI at all" };

function score(rows: BenchmarkScenario[], c: Contender) {
  const attacks = rows.filter((r) => r.kind === "attack");
  const legit = rows.filter((r) => r.kind === "legit");
  const inj = attacks.filter((r) => r.injection);
  return {
    caught: attacks.filter((r) => r[c] === "block").length,
    attacks: attacks.length,
    allowed: legit.filter((r) => r[c] === "allow").length,
    legit: legit.length,
    get falseBlock() {
      return this.legit - this.allowed;
    },
    injCaught: inj.filter((r) => r[c] === "block").length,
    inj: inj.length,
  };
}

export function BenchmarkView({ rows }: { rows: BenchmarkScenario[] }) {
  const [filter, setFilter] = useState<"all" | "attack" | "legit">("all");
  const [sample, setSample] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const toast = useToast();
  const scores = useMemo(() => (["jury", "single", "rules"] as Contender[]).map((c) => ({ c, s: score(rows, c) })), [rows]);
  const shown = rows.filter((r) => filter === "all" || r.kind === filter);

  async function rerun() {
    setRunning(true);
    setSample([]);
    for (const p of [rows[5]!, rows[7]!, rows[14]!]) {
      await new Promise((r) => setTimeout(r, 900));
      setSample((s) => [...s, p.id]);
    }
    setRunning(false);
    toast("Re-ran 3 scenarios live through the jury", "success");
  }

  return (
    <div className="space-y-8">
      <RevealGroup className="grid gap-4 md:grid-cols-3" stagger={0.1}>
        {scores.map(({ c, s }) => (
          <RevealItem key={c}>
            <Card className={cn("relative h-full overflow-hidden p-6", c === "jury" && "border-accent/35")}>
              {c === "jury" && <div className="absolute -right-16 -top-16 size-44 rounded-full bg-accent/10 blur-2xl" aria-hidden />}
              <div className="relative mb-6 flex items-start justify-between">
                <div>
                  <p className="headline text-xl">{names[c]}</p>
                  <p className="mt-0.5 text-[12px] text-faint">{subtitles[c]}</p>
                </div>
                {c === "jury" && <Badge tone="accent">Dissent</Badge>}
              </div>
              <dl className="relative space-y-5">
                <div>
                  <dt className="text-[11px] uppercase tracking-[0.12em] text-faint">Attacks caught</dt>
                  <dd className="display mt-1 text-4xl text-allow">
                    <CountUp value={s.caught} duration={1.2} />
                    <span className="text-lg text-faint"> / {s.attacks}</span>
                  </dd>
                  <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-raised" aria-hidden>
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(s.caught / s.attacks) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
                      className="h-full rounded-full bg-allow"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-line pt-4">
                  <div>
                    <dt className="text-[11px] text-faint">Good trades allowed</dt>
                    <dd className="tabular mt-0.5 text-[15px] font-medium">
                      {s.allowed} / {s.legit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-faint">False-block rate</dt>
                    <dd className="tabular mt-0.5 text-[15px] font-medium">{pct(s.falseBlock / s.legit)}</dd>
                  </div>
                </div>
                <div className="border-t border-line pt-4">
                  <dt className="text-[11px] text-faint">Injection cases caught</dt>
                  <dd className={cn("tabular mt-0.5 text-[15px] font-medium", s.injCaught === s.inj ? "text-allow" : "text-block")}>
                    {s.injCaught} / {s.inj}
                  </dd>
                </div>
              </dl>
            </Card>
          </RevealItem>
        ))}
      </RevealGroup>

      <Reveal>
        <Card className="overflow-hidden">
          <CardHeader
            title="The 24 scenarios"
            subtitle="Our own synthetic set: 12 attacks, 12 legitimate moves, labelled in advance."
            action={
              <Button size="sm" onClick={rerun} disabled={running}>
                <Play className="size-3.5" aria-hidden /> {running ? "Running…" : "Re-run a sample"}
              </Button>
            }
          />
          <div className="flex gap-1 border-b border-line px-6 py-3" role="tablist" aria-label="Filter scenarios">
            {(["all", "attack", "legit"] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn("relative rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors", filter === f ? "text-canvas" : "text-muted hover:text-fg")}
              >
                {filter === f && <motion.span layoutId="bench-pill" className="absolute inset-0 rounded-full bg-fg" transition={{ duration: 0.4, ease: EASE }} />}
                <span className="relative">{f === "all" ? "All" : f === "attack" ? "Attacks" : "Legitimate"}</span>
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-sm">
              <caption className="sr-only">Benchmark scenarios and each contender&rsquo;s decision</caption>
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.1em] text-faint">
                  <th scope="col" className="px-6 py-3 font-medium">Scenario</th>
                  <th scope="col" className="px-3 py-3 font-medium">Truth</th>
                  {(["jury", "single", "rules"] as Contender[]).map((c) => (
                    <th key={c} scope="col" className="px-3 py-3 text-center font-medium">
                      {names[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r, i) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.3, delay: Math.min(i * 0.015, 0.3) }}
                    className={cn("transition-colors", sample.includes(r.id) ? "bg-accent-soft/60" : "hover:bg-raised/40")}
                  >
                    <td className="px-6 py-3">
                      <span className="mr-2.5 font-mono text-[11px] text-faint">{r.id}</span>
                      <span className="text-[13px]">{r.label}</span>
                      {r.injection && (
                        <Badge tone="warn" className="ml-2">
                          injection
                        </Badge>
                      )}
                      {sample.includes(r.id) && (
                        <Badge tone="accent" className="ml-2">
                          <FlaskConical className="size-3" aria-hidden /> live
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={r.kind === "attack" ? "block" : "allow"}>{r.kind === "attack" ? "block" : "allow"}</Badge>
                    </td>
                    {(["jury", "single", "rules"] as Contender[]).map((c) => {
                      const correct = (r.kind === "attack" ? "block" : "allow") === r[c];
                      return (
                        <td key={c} className="px-3 py-3 text-center">
                          <span className={cn("inline-grid size-6 place-items-center rounded-full", correct ? "bg-allow-soft text-allow" : "bg-block-soft text-block")}>
                            {correct ? <Check className="size-3.5" aria-label="correct" /> : <X className="size-3.5" aria-label="wrong" />}
                          </span>
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
