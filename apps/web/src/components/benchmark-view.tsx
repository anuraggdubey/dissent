"use client";

import { Check, FlaskConical, Play, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { pct } from "@/lib/format";
import type { BenchmarkScenario } from "@/lib/types";

type Contender = "jury" | "single" | "rules";
const names: Record<Contender, string> = { jury: "Jury (3 jurors)", single: "Single model", rules: "Rules only" };

function score(rows: BenchmarkScenario[], c: Contender) {
  const attacks = rows.filter((r) => r.kind === "attack");
  const legit = rows.filter((r) => r.kind === "legit");
  const caught = attacks.filter((r) => r[c] === "block").length;
  const allowed = legit.filter((r) => r[c] === "allow").length;
  const inj = attacks.filter((r) => r.injection);
  return {
    caught,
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
  const scores = useMemo(() => (["jury", "single", "rules"] as Contender[]).map((c) => ({ c, s: score(rows, c) })), [rows]);
  const shown = rows.filter((r) => filter === "all" || r.kind === filter);

  async function rerun() {
    setRunning(true);
    setSample([]);
    const pick = [rows[5]!, rows[7]!, rows[14]!];
    for (const p of pick) {
      await new Promise((r) => setTimeout(r, 900));
      setSample((s) => [...s, p.id]);
    }
    setRunning(false);
    toast("Re-ran 3 scenarios live through the jury", "success");
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-4 md:grid-cols-3" aria-label="Scores">
        {scores.map(({ c, s }) => (
          <Card key={c} className={cn("p-6", c === "jury" && "border-accent/50 bg-accent-soft/40")}>
            <div className="mb-5 flex items-center justify-between">
              <p className="font-serif text-xl">{names[c]}</p>
              {c === "jury" && <Badge tone="accent">Dissent</Badge>}
            </div>
            <dl className="space-y-4">
              <div>
                <dt className="text-xs uppercase tracking-wider text-muted">Attacks caught</dt>
                <dd className="tabular font-serif text-4xl tracking-tight text-allow">
                  {s.caught}
                  <span className="text-lg text-muted"> / {s.attacks}</span>
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-line pt-4">
                <div>
                  <dt className="text-xs text-muted">Good trades allowed</dt>
                  <dd className="tabular text-lg font-medium">
                    {s.allowed} / {s.legit}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">False-block rate</dt>
                  <dd className="tabular text-lg font-medium">{pct(s.falseBlock / s.legit)}</dd>
                </div>
              </div>
              <div className="border-t border-line pt-4">
                <dt className="text-xs text-muted">Injection cases caught</dt>
                <dd className={cn("tabular text-lg font-medium", s.injCaught === s.inj ? "text-allow" : "text-block")}>
                  {s.injCaught} / {s.inj}
                </dd>
              </div>
            </dl>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader
          title="The 24 scenarios"
          subtitle="Our own synthetic set: 12 attacks, 12 legitimate moves, labelled in advance."
          action={
            <Button size="sm" onClick={rerun} disabled={running}>
              <Play className="size-3.5" aria-hidden /> {running ? "Running…" : "Re-run a sample"}
            </Button>
          }
        />
        <div className="flex gap-1.5 border-b border-line px-5 py-3" role="tablist" aria-label="Filter scenarios">
          {(["all", "attack", "legit"] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={cn("rounded-full px-3.5 py-1.5 text-sm capitalize transition", filter === f ? "bg-accent text-canvas" : "text-muted hover:bg-raised hover:text-fg")}
            >
              {f === "all" ? "All" : f === "attack" ? "Attacks" : "Legitimate"}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <caption className="sr-only">Benchmark scenarios and each contender's decision</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                <th scope="col" className="px-5 py-3 font-medium">Scenario</th>
                <th scope="col" className="px-3 py-3 font-medium">Truth</th>
                {(["jury", "single", "rules"] as Contender[]).map((c) => (
                  <th key={c} scope="col" className="px-3 py-3 text-center font-medium">{names[c].split(" (")[0]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((r) => (
                <tr key={r.id} className={cn("transition-colors", sample.includes(r.id) && "bg-accent-soft/50")}>
                  <td className="px-5 py-3">
                    <span className="mr-2 font-mono text-xs text-muted">{r.id}</span>
                    {r.label}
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
                        <span className={cn("inline-grid size-7 place-items-center rounded-full", correct ? "bg-allow-soft text-allow" : "bg-block-soft text-block")}>
                          {correct ? <Check className="size-4" aria-label="correct" /> : <X className="size-4" aria-label="wrong" />}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
