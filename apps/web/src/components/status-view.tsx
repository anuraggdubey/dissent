"use client";

import { CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { EASE } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import type { StatusCheck } from "@/lib/types";

export function StatusView({ initial }: { initial: StatusCheck[] }) {
  const [checks, setChecks] = useState(initial);
  const [loading, setLoading] = useState(false);
  const ok = checks.every((c) => c.ok);

  async function recheck() {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 900)); // replaced by GET /api/status
    setChecks((cs) => cs.map((c) => ({ ...c, latencyMs: Math.max(30, Math.round(c.latencyMs * (0.8 + Math.random() * 0.4))) })));
    setLoading(false);
  }

  return (
    <div className="space-y-5">
      <Card className={cn("flex flex-col gap-4 p-7 transition-colors sm:flex-row sm:items-center sm:justify-between", ok ? "border-allow/30 bg-allow-soft" : "border-block/30 bg-block-soft")}>
        <div className="flex items-center gap-4" aria-live="polite">
          {ok ? <CheckCircle2 className="size-10 shrink-0 text-allow" aria-hidden /> : <XCircle className="size-10 shrink-0 text-block" aria-hidden />}
          <div>
            <p className={cn("display text-2xl", ok ? "text-allow" : "text-block")}>{ok ? "All systems ready" : "Something needs attention"}</p>
            <p className="mt-0.5 text-[13px] text-fg/65">
              {checks.filter((c) => c.ok).length} of {checks.length} checks passing
            </p>
          </div>
        </div>
        <Button variant="secondary" onClick={recheck} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />} Re-check
        </Button>
      </Card>

      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          {checks.map((c, i) => (
            <motion.li
              key={c.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, delay: i * 0.05, ease: EASE }}
              className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-raised/40"
            >
              <span className={cn("size-2 shrink-0 rounded-full", loading ? "animate-pulse bg-faint" : c.ok ? "bg-allow" : "bg-block")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">{c.label}</p>
                <p className="truncate text-[13px] text-muted">{c.detail}</p>
              </div>
              <span className="tabular shrink-0 font-mono text-[11px] text-faint">{c.latencyMs} ms</span>
              <span className={cn("w-10 shrink-0 text-right text-[11px] font-semibold uppercase tracking-wide", c.ok ? "text-allow" : "text-block")}>{c.ok ? "ok" : "down"}</span>
            </motion.li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
