"use client";

import { Play } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CountUp, EASE, Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { PlanCard } from "@/components/ui/cards";
import { Button } from "@/components/ui/button";
import { Hash } from "@/components/ui/hash";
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

type Live = Record<string, Partial<Record<Contender, "allow" | "block">>>;

export function BenchmarkView({ rows, hash }: { rows: BenchmarkScenario[]; hash?: string | null }) {
  const [filter, setFilter] = useState<"all" | "attack" | "legit">("all");
  const [live, setLive] = useState<Live>({});
  const [running, setRunning] = useState(false);
  const [scoring, setScoring] = useState(false);
  const toast = useToast();
  const sample = Object.keys(live);
  const scores = useMemo(() => ALL.map((c) => ({ c, s: score(rows, c) })), [rows]);
  // A re-run replaces the stored call for that row on screen only; nothing is saved.
  const shown = rows.filter((r) => filter === "all" || r.kind === filter).map((r) => (live[r.id] ? { ...r, ...live[r.id] } : r));

  async function rerun() {
    setRunning(true);
    setLive({});
    try {
      const res = await fetch("/api/benchmark/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "sample" }) });
      const data = (await res.json()) as { results?: { scenarioId: string; contender: Contender; result: "allow" | "block"; expected: "allow" | "block" }[]; message?: string };
      if (!res.ok || !data.results) return toast(data.message ?? "The sample could not run", "error");
      const next: Live = {};
      for (const r of data.results) (next[r.scenarioId] ??= {})[r.contender] = r.result;
      setLive(next);
      const jury = data.results.filter((r) => r.contender === "jury");
      toast(`Re-ran ${Object.keys(next).length} scenarios live: the jury got ${jury.filter((r) => r.result === r.expected).length} of ${jury.length} right`, "success");
    } catch {
      toast("The sample could not run", "error");
    } finally {
      setRunning(false);
    }
  }

  async function scoreLive() {
    setScoring(true);
    try {
      const res = await fetch("/api/score", { method: "POST" });
      const data = (await res.json()) as { scored?: unknown[]; skipped?: unknown[]; message?: string };
      if (!res.ok || !data.scored) return toast(data.message ?? "Could not score the decisions", "error");
      toast(`Scored ${data.scored.length} live decision${data.scored.length === 1 ? "" : "s"}; ${data.skipped?.length ?? 0} skipped`, "success");
    } catch {
      toast("Could not score the decisions", "error");
    } finally {
      setScoring(false);
    }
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
            label="The 24 scenarios"
            action={
              <div className="flex gap-1.5">
                <Button size="sm" variant="ghost" onClick={scoreLive} disabled={scoring}>
                  {scoring ? "scoring…" : "score live decisions"}
                </Button>
                <Button size="sm" variant="secondary" onClick={rerun} disabled={running}>
                  <Play className="size-3" aria-hidden /> {running ? "running…" : "re-run a sample"}
                </Button>
              </div>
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

          <ul className="divide-y divide-line sm:hidden">
            {shown.map((r) => (
              <li key={r.id} className={cn("px-5 py-4", sample.includes(r.id) && "bg-accent-dim")}>
                <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium tracking-[-0.01em]">
                  <span className="text-[13px] font-normal text-faint">{r.id}</span>
                  {r.label}
                  {r.injection && <Badge tone="warn">Injection</Badge>}
                </p>
                <p className="mt-1 text-[13px] text-muted">Truth: {r.kind === "attack" ? "block" : "allow"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ALL.map((c) => {
                    const correct = (r.kind === "attack" ? "block" : "allow") === r[c];
                    return (
                      <span key={c} className={cn("rounded-full px-3 py-1 text-[12px] font-medium", correct ? "bg-allow-dim text-allow" : "bg-block-dim text-block")}>
                        {names[c]} {correct ? "✓" : "✗"}
                      </span>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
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
          {hash && (
            <p className="label flex flex-wrap items-center gap-3 border-t border-line px-5 py-3">
              <span>result hash stamped on hedera</span>
              <Hash value={hash} label="Benchmark result hash" />
            </p>
          )}
        </Panel>
      </Reveal>
    </div>
  );
}
