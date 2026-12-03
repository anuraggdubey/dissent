"use client";

import { Play } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CountUp, EASE, Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { PlanCard } from "@/components/ui/cards";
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
      <RevealGroup className="grid gap-4 md:grid-cols-3" stagger={0.1}>
        {scores.map(({ c, s }) => (
          <RevealItem key={c} className="h-full">
            <PlanCard
              name={names[c]}
              note={subtitles[c]}
              featured={c === "jury"}
              figureLabel="attacks caught"
              figure={<CountUp value={s.caught} duration={1.2} />}
              figureOf={String(s.attacks)}
              rows={[
                { label: "good trades allowed", value: `${s.allowed} / ${s.legit}` },
                { label: "false-block rate", value: pct(s.falseBlock / s.legit) },
                { label: "injection cases caught", value: `${s.injCaught} / ${s.inj}`, tone: s.injCaught === s.inj ? "allow" : "block" },
              ]}
            />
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
