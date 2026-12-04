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
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      const data = (await res.json()) as { checks?: StatusCheck[] };
      if (data.checks) setChecks(data.checks);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel className={cn("p-5 transition-colors sm:p-6", ok ? "tint-allow" : "tint-block")}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div aria-live="polite">
            <p className="cap flex items-center gap-2">
              <span className={cn("size-2 rounded-full", ok ? "bg-allow" : "bg-block")} aria-hidden />
              System status
            </p>
            <p className="mt-3 text-[1.5rem] font-medium tracking-[-0.03em]">{ok ? "All systems operational" : "Needs attention"}</p>
            <p className="mt-1 text-[14px] text-muted">
              {passing} of {checks.length} checks passing
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={recheck} disabled={loading} className="self-start sm:self-auto">
            {loading ? <Loader2 className="size-3 animate-spin" aria-hidden /> : <RefreshCw className="size-3" aria-hidden />} Re-check
          </Button>
        </div>
      </Panel>

      <Panel className="overflow-hidden pb-1">
        <PanelHead label="Dependencies" />
        <ul className="px-6">
          {checks.map((c, i) => (
            <motion.li
              key={c.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: i * 0.05, ease: EASE }}
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line py-3 last:border-0"
            >
              <span className="order-1 flex basis-full items-center gap-3 sm:basis-0 sm:flex-1">
                <span className={cn("size-2 shrink-0 rounded-full", loading ? "animate-pulse bg-faint" : c.ok ? "bg-allow" : "bg-block")} aria-hidden />
                <span className="min-w-0 text-[15px] font-medium tracking-[-0.01em]">{c.label}</span>
              </span>
              <span className="tabular order-3 text-[13px] text-faint sm:order-2">{c.latencyMs} ms</span>
              <span className={cn("order-4 w-24 rounded-full px-2.5 py-1 text-center text-[12px] font-medium leading-none sm:order-3", c.ok ? "bg-allow-dim text-allow" : "bg-block-dim text-block")}>
                {c.ok ? "Operational" : "Down"}
              </span>
              <p className="order-2 basis-full break-words pl-5 text-[13px] leading-snug text-muted sm:order-4">{c.detail}</p>
            </motion.li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
