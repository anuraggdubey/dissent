"use client";

import { CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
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
    <div className="space-y-6">
      <Card className={cn("flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between", ok ? "border-allow/40 bg-allow-soft" : "border-block/40 bg-block-soft")}>
        <div className="flex items-center gap-4" aria-live="polite">
          {ok ? <CheckCircle2 className="size-10 text-allow" aria-hidden /> : <XCircle className="size-10 text-block" aria-hidden />}
          <div>
            <p className={cn("font-serif text-2xl", ok ? "text-allow" : "text-block")}>{ok ? "All systems ready" : "Something needs attention"}</p>
            <p className="text-sm text-fg/70">
              {checks.filter((c) => c.ok).length} of {checks.length} checks passing
            </p>
          </div>
        </div>
        <Button variant="secondary" onClick={recheck} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />} Re-check
        </Button>
      </Card>

      <Card>
        <ul className="divide-y divide-line">
          {checks.map((c, i) => (
            <motion.li key={c.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex items-center gap-4 px-5 py-4">
              <span className={cn("size-2.5 shrink-0 rounded-full", loading ? "animate-pulse bg-muted" : c.ok ? "bg-allow" : "bg-block")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{c.label}</p>
                <p className="truncate text-sm text-muted">{c.detail}</p>
              </div>
              <span className="tabular font-mono text-xs text-muted">{c.latencyMs} ms</span>
              <span className={cn("w-12 text-right text-xs font-semibold uppercase tracking-wider", c.ok ? "text-allow" : "text-block")}>{c.ok ? "ok" : "down"}</span>
            </motion.li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
