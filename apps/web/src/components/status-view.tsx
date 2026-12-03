"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Panel, PanelHead } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import type { StatusCheck } from "@/lib/types";

export function StatusView({ initial }: { initial: StatusCheck[] }) {
  const [checks, setChecks] = useState(initial);
  const [loading, setLoading] = useState(false);
  const ok = checks.every((c) => c.ok);
  const passing = checks.filter((c) => c.ok).length;

  async function recheck() {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 900)); // replaced by GET /api/status
    setChecks((cs) => cs.map((c) => ({ ...c, latencyMs: Math.max(30, Math.round(c.latencyMs * (0.8 + Math.random() * 0.4))) })));
    setLoading(false);
  }

  return (
    <div className="space-y-5">
      <Panel className={cn("relative overflow-hidden transition-colors", ok ? "border-allow/30" : "border-block/30")}>
        <div className={cn("absolute -top-32 left-0 size-96 rounded-full blur-[90px]", ok ? "bg-allow/10" : "bg-block/10")} aria-hidden />
        <div className="relative flex flex-col gap-5 px-6 py-8 sm:flex-row sm:items-end sm:justify-between">
          <div aria-live="polite">
            <p className="label mb-3">system</p>
            <p className={cn("display text-[clamp(2rem,6vw,3rem)]", ok ? "text-allow" : "text-block")}>{ok ? "ALL GREEN" : "ATTENTION"}</p>
            <p className="label mt-3 tabular">
              {passing} / {checks.length} checks passing
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={recheck} disabled={loading}>
            {loading ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <RefreshCw className="size-3" aria-hidden />} re-check
          </Button>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <PanelHead label="dependencies" />
        <ul className="divide-y divide-line">
          {checks.map((c, i) => (
            <motion.li
              key={c.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: i * 0.05, ease: EASE }}
              className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-raised"
            >
              <span className={cn("size-1.5 shrink-0 rounded-full", loading ? "animate-pulse bg-faint" : c.ok ? "bg-allow" : "bg-block")} aria-hidden />
              <span className="w-40 shrink-0 text-[13px] font-medium">{c.label}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-faint">{c.detail}</span>
              <span className="label shrink-0 tabular">{c.latencyMs} ms</span>
              <span className={cn("label w-8 shrink-0 text-right", c.ok ? "text-allow" : "text-block")}>{c.ok ? "ok" : "down"}</span>
            </motion.li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
