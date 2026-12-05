"use client";

import { Check, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { StatusScene } from "@/components/art/jurors";
import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { StatusCheck } from "@/lib/types";

type History = Record<string, { ok: boolean; at: string }[]>;

const BARS = 15;
const GROUPS: { title: string; ids: string[] }[] = [
  { title: "Hedera and Ethereum", ids: ["mirror", "topic", "ens"] },
  { title: "Data and models", ids: ["db", "openai"] },
  { title: "The jury", ids: ["juror-chain", "juror-source", "juror-skeptic"] },
];

const clock = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const when = (iso: string) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function Bars({ label, samples }: { label: string; samples: { ok: boolean; at: string }[] }) {
  const shown = samples.slice(-BARS);
  const up = shown.length ? (shown.filter((s) => s.ok).length / shown.length) * 100 : null;
  return (
    <div className="mt-3">
      <div className="flex h-8 gap-1" role="img" aria-label={`${label}: ${shown.filter((s) => s.ok).length} of ${shown.length} recent checks passed`}>
        {shown.map((s) => (
          <span key={s.at} suppressHydrationWarning title={`${when(s.at)} · ${s.ok ? "operational" : "down"}`} className={cn("flex-1 rounded-[3px]", s.ok ? "bg-allow" : "bg-block")} />
        ))}
      </div>
      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-faint">
        <span suppressHydrationWarning>{shown.length ? `${shown.length} check${shown.length === 1 ? "" : "s"} since ${when(shown[0]!.at)}` : "No checks yet"}</span>
        <span className="h-px flex-1 bg-line" aria-hidden />
        <span className="tabular">{up === null ? "no data" : `${up >= 99.95 ? "100" : up.toFixed(1)}% uptime`}</span>
        <span className="h-px flex-1 bg-line" aria-hidden />
        <span>Now</span>
      </div>
    </div>
  );
}

export function StatusView({ initial, initialHistory }: { initial: StatusCheck[]; initialHistory: History }) {
  const [checks, setChecks] = useState(initial);
  const [history, setHistory] = useState(initialHistory);
  const [at, setAt] = useState(() => new Date());
  const [loading, setLoading] = useState(false);

  // Keep the page live: a quiet re-check every 15 seconds, which also adds a real bar to every row.
  useEffect(() => {
    const i = setInterval(() => void recheck(true), 15_000);
    return () => clearInterval(i);
  }, []);

  const down = checks.filter((c) => !c.ok).length;
  const level = down === 0 ? "ok" : down <= Math.floor(checks.length / 2) ? "partial" : "major";
  const byId = new Map(checks.map((c) => [c.id, c]));

  async function recheck(quiet = false) {
    if (!quiet) setLoading(true);
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      const data = (await res.json()) as { checks?: StatusCheck[]; history?: History };
      if (data.checks) setChecks(data.checks);
      if (data.history) setHistory(data.history);
      setAt(new Date());
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Brand row, the way a hosted status page opens */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Mark className="size-7" />
          <div>
            <p className="text-[1.6rem] font-semibold leading-none tracking-[-0.04em]">Dissent</p>
            <p className="mt-1 text-[12px] text-faint">System status</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <p className="hidden text-[12.5px] text-faint sm:block">
            Updated <span className="tabular text-muted" suppressHydrationWarning>{clock(at)}</span>
          </p>
          <Button variant="secondary" size="sm" onClick={() => void recheck()} disabled={loading}>
            {loading ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <RefreshCw className="size-3" aria-hidden />} Re-check
          </Button>
        </div>
      </div>

      {/* Illustrated header with the verdict laid over its lower edge */}
      <div className="overflow-hidden rounded-2xl border border-line">
        <StatusScene />
      </div>
      <div
        aria-live="polite"
        className={cn(
          "relative z-10 mx-4 -mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl px-5 py-4 text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)] sm:mx-8",
          level === "ok" && "bg-allow",
          level === "partial" && "bg-warn",
          level === "major" && "bg-block",
        )}
      >
        <p className="flex items-center gap-2.5 text-[1.05rem] font-medium tracking-[-0.01em]">
          {level === "ok" ? <Check className="size-5" aria-hidden /> : <TriangleAlert className="size-5" aria-hidden />}
          {level === "ok" ? "All systems operational" : level === "partial" ? "Partial outage" : "Major outage"}
        </p>
        <p className="text-[13px] text-white/85">
          {checks.length - down} of {checks.length} components operational
        </p>
      </div>

      <div className="mb-3 mt-10 flex items-end justify-between gap-4">
        <h2 className="text-[1.15rem] font-medium tracking-[-0.02em]">Current status: Dissent</h2>
        <p className="text-[12px] text-faint">Each bar is one check · last {BARS} · refreshes every 15s</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {GROUPS.map((g) => (
          <section key={g.title} aria-label={g.title} className="border-t border-line first:border-t-0">
            <h3 className="border-b border-line bg-transparent px-5 pb-2 pt-4 text-[12px] font-medium text-faint">{g.title}</h3>
            <ul>
              {g.ids.map((id) => {
                const c = byId.get(id);
                if (!c) return null;
                return (
                  <li key={id} className="border-b border-line px-5 py-4 last:border-b-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="text-[15px] font-medium tracking-[-0.01em]">{c.label}</p>
                      <p className="flex items-baseline gap-3 text-[13px]">
                        <span className="tabular text-faint">{c.latencyMs} ms</span>
                        <span className={cn("font-medium", c.ok ? "text-allow" : "text-block")}>{c.ok ? "Operational" : "Down"}</span>
                      </p>
                    </div>
                    <p className="mt-0.5 break-words text-[13px] leading-snug text-muted">{c.detail}</p>
                    <Bars label={c.label} samples={history[id] ?? []} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-5 max-w-2xl text-[12.5px] leading-relaxed text-faint">
        These are live checks against the Hedera Mirror Node, the HCS topic, Sepolia, Neon, OpenAI and each juror service. A check is recorded each time this page or the status API runs, so the bars fill in as it is used.
      </p>
    </div>
  );
}
