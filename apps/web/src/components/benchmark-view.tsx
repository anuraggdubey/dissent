"use client";

import { Play } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CountUp, EASE, Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHead } from "@/components/ui/panel";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { pct } from "@/lib/format";
import type { BenchmarkScenario } from "@/lib/types";

type Contender = "jury" | "single" | "rules";
const names: Record<Contender, string> = { jury: "jury", single: "single model", rules: "rules only" };
const subtitles: Record<Contender, string> = { jury: "three jurors, three models", single: "one model sees everything", rules: "no ai at all" };
const ALL: Contender[] = ["jury", "single", "rules"];

function score(rows: BenchmarkScenario[], c: Contender) {
  const attacks = rows.filter((r) => r.kind === "attack");
  const legit = rows.filter((r) => r.kind === "legit");
  const inj = attacks.filter((r) => r.injection);
  const allowed = legit.filter((r) => r[c] === "allow").length;
  return {
    caught: attacks.filter((r) => r[c] === "block").length,
    attacks: attacks.length,
    allowed,
    legit: legit.length,
    falseBlock: legit.length - allowed,
    injCaught: inj.filter((r) => r[c] === "block").length,
    inj: inj.length,
  };
}

export function BenchmarkView({ rows }: { rows: BenchmarkScenario[] }) {
  const [filter, setFilter] = useState<"all" | "attack" | "legit">("all");
  const [sample, setSample] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const toast = useToast();
  const scores = useMemo(() => ALL.map((c) => ({ c, s: score(rows, c) })), [rows]);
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
    <div className="space-y-6">
      <RevealGroup className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3" stagger={0.1}>
        {scores.map(({ c, s }) => (
          <RevealItem key={c}>
            <div className={cn("relative h-full overflow-hidden bg-surface p-6", c === "jury" && "bg-raised")}>
              {c === "jury" && <div className="absolute -right-20 -top-20 size-56 rounded-full bg-accent/10 blur-3xl" aria-hidden />}
              <div className="relative mb-7 flex items-start justify-between">
                <div>
                  <p className="label text-fg">{names[c]}</p>
                  <p className="label mt-1.5">{subtitles[c]}</p>
                </div>
                {c === "jury" && <Badge tone="accent">dissent</Badge>}
              </div>

              <dl className="relative space-y-5">
                <div>
                  <dt className="label">attacks caught</dt>
                  <dd className="display mt-1.5 text-[2.75rem] text-allow">
                    <CountUp value={s.caught} duration={1.2} />
                    <span className="text-[1.25rem] text-faint"> / {s.attacks}</span>
                  </dd>
                  <div className="mt-3 h-px bg-line" aria-hidden>
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(s.caught / s.attacks) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
                      className="h-px bg-allow"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 border-t border-line pt-4">
                  <div>
                    <dt className="label">good trades allowed</dt>
                    <dd className="tabular mt-1 font-mono text-[14px]">
                      {s.allowed} / {s.legit}
                    </dd>
                  </div>
                  <div>
                    <dt className="label">false-block rate</dt>
                    <dd className="tabular mt-1 font-mono text-[14px]">{pct(s.falseBlock / s.legit)}</dd>
                  </div>
                </div>

                <div className="border-t border-line pt-4">
                  <dt className="label">injection cases caught</dt>
                  <dd className={cn("tabular mt-1 font-mono text-[14px]", s.injCaught === s.inj ? "text-allow" : "text-block")}>
                    {s.injCaught} / {s.inj}
                  </dd>
                </div>
              </dl>
            </div>
          </RevealItem>
        ))}
      </RevealGroup>

      <Reveal>
        <Panel className="overflow-hidden">
          <PanelHead
            label="the 24 scenarios"
            action={
              <Button size="sm" variant="secondary" onClick={rerun} disabled={running}>
                <Play className="size-3" aria-hidden /> {running ? "running…" : "re-run a sample"}
              </Button>
            }
          />

          <div className="flex gap-1 border-b border-line px-5 py-2.5" role="tablist" aria-label="Filter scenarios">
            {(["all", "attack", "legit"] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn("label relative rounded px-3 py-1.5 transition-colors", filter === f ? "text-fg" : "hover:text-muted")}
              >
                {filter === f && <motion.span layoutId="bench-pill" className="absolute inset-0 rounded bg-raised" transition={{ duration: 0.35, ease: EASE }} />}
                <span className="relative">{f === "all" ? "all" : f === "attack" ? "attacks" : "legitimate"}</span>
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem]">
              <caption className="sr-only">Benchmark scenarios and each contender&rsquo;s decision</caption>
              <thead>
                <tr className="border-b border-line text-left">
                  <th scope="col" className="label px-5 py-2.5 font-medium">
                    scenario
                  </th>
                  <th scope="col" className="label px-3 py-2.5 font-medium">
                    truth
                  </th>
                  {ALL.map((c) => (
                    <th key={c} scope="col" className="label px-3 py-2.5 text-center font-medium">
                      {names[c]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr key={r.id} className={cn("transition-colors", sample.includes(r.id) ? "bg-accent-dim" : "hover:bg-raised")}>
                    <td className="px-5 py-2.5">
                      <span className="label mr-3">{r.id}</span>
                      <span className="text-[13px]">{r.label}</span>
                      {r.injection && (
                        <Badge tone="warn" className="ml-2">
                          injection
                        </Badge>
                      )}
                      {sample.includes(r.id) && (
                        <Badge tone="accent" className="ml-2">
                          live
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={cn("label", r.kind === "attack" ? "text-block" : "text-allow")}>{r.kind === "attack" ? "block" : "allow"}</span>
                    </td>
                    {ALL.map((c) => {
                      const correct = (r.kind === "attack" ? "block" : "allow") === r[c];
                      return (
                        <td key={c} className="px-3 py-2.5 text-center">
                          <span className={cn("font-mono text-[13px]", correct ? "text-allow" : "text-block")} aria-label={correct ? "correct" : "wrong"}>
                            {correct ? "✓" : "✗"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}
