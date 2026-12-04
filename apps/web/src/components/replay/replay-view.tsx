"use client";

import { Pencil } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { EASE } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Hash } from "@/components/ui/hash";
import { Panel, PanelHead } from "@/components/ui/panel";
import { hashLines, type RawLine } from "@dissent/shared/replay";
import { cn } from "@/lib/cn";
import type { Decision, ReplayEvent } from "@/lib/types";

type RowState = "waiting" | "checking" | "match" | "edited";

const sha256 = async (s: string) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
};

/** Fetches the decision's messages straight from the mirror node and hashes them in this browser. */
async function recompute(v: { topic: string; mirror: string; proposalId: string }, fromSeq: number): Promise<Map<number, string>> {
  const lines: RawLine[] = [];
  let url: string | null = `${v.mirror}/topics/${v.topic}/messages?sequencenumber=gte:${fromSeq}&limit=100&order=asc`;
  while (url && lines.length < 1000) {
    const res: Response = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`mirror node answered ${res.status}`);
    const page: { messages: { sequence_number: number; message: string }[]; links?: { next?: string | null } } = await res.json();
    for (const m of page.messages) {
      try {
        const bytes = Uint8Array.from(atob(m.message), (c) => c.charCodeAt(0));
        const msg = JSON.parse(new TextDecoder().decode(bytes));
        if (msg?.proposalId === v.proposalId) lines.push({ seq: m.sequence_number, msg });
      } catch {
        /* not one of ours */
      }
    }
    url = page.links?.next ? new URL(page.links.next, v.mirror).toString() : null;
  }
  return hashLines(lines, sha256);
}

export function ReplayView({ decision, events, verify }: { decision: Decision; events: ReplayEvent[]; verify?: { topic: string; mirror: string; proposalId: string } }) {
  const [tamper, setTamper] = useState(false);
  const [progress, setProgress] = useState(0);
  const [runId, setRunId] = useState(0);
  // Hashes this browser computed itself from Hedera. Null while fetching; "failed" if the mirror node was unreachable.
  const [live, setLive] = useState<Map<number, string> | "failed" | null>(verify ? null : new Map());

  useEffect(() => {
    if (!verify) return;
    const seqs = events.map((e) => e.seq).filter((n) => Number.isFinite(n) && n >= 1);
    if (seqs.length === 0) {
      setLive(new Map());
      return;
    }
    let cancelled = false;
    setLive(null);
    recompute(verify, Math.min(...seqs))
      .then((m) => !cancelled && setLive(m))
      .catch(() => !cancelled && setLive("failed"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, verify?.proposalId]);

  // Tampering rewrites one revealed vote in the database copy, which is what the real check catches.
  const tamperedIndex = events.findIndex((e) => e.type === "reveal");
  const hederaHash = (e: ReplayEvent) => (live instanceof Map && live.size > 0 ? (live.get(e.seq) ?? "missing from hedera") : e.hash);
  const rows = events.map((e, i) => {
    const base = { ...e, hash: hederaHash(e) };
    return tamper && i === tamperedIndex ? { ...base, dbHash: base.hash.replace(/^.{6}/, "ffffff") } : base;
  });
  const ready = live !== null;

  useEffect(() => {
    if (!ready) return;
    setProgress(0);
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= rows.length) {
          clearInterval(id);
          return p;
        }
        return p + 1;
      });
    }, 280);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, tamper, events.length, ready]);

  const stateOf = (i: number): RowState =>
    i >= progress ? (i === progress ? "checking" : "waiting") : rows[i]!.hash === rows[i]!.dbHash ? "match" : "edited";
  const checked = Math.min(progress, rows.length);
  const bad = rows.slice(0, checked).filter((r) => r.hash !== r.dbHash).length;
  const finished = progress >= rows.length;
  const pctDone = (checked / rows.length) * 100;

  return (
    <div className="space-y-5">
      <Panel className={cn("overflow-hidden transition-colors duration-500", finished && (bad ? "border-block/40" : "border-allow/35"))}>
        <PanelHead
          label="verification"
          action={
            <div className="flex gap-1.5">
              <Button variant={tamper ? "danger" : "secondary"} size="sm" onClick={() => setTamper((t) => !t)}>
                <Pencil className="size-3" aria-hidden /> {tamper ? "undo the edit" : "edit a vote in the database"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setRunId((r) => r + 1)}>
                re-verify
              </Button>
            </div>
          }
        />
        <div className="px-5 py-6" aria-live="polite">
          <p
            className={cn(
              "display text-[clamp(1.5rem,4vw,2.25rem)] transition-colors duration-500",
              !finished ? "text-fg" : bad ? "text-block" : "text-allow",
            )}
          >
            {!finished ? "Recomputing from the mirror node…" : live === "failed" ? "Could not reach the mirror node from this browser" : bad ? `${bad} line${bad > 1 ? "s were" : " was"} edited` : "Every line matches Hedera"}
          </p>
          <p className="label mt-3 flex flex-wrap items-center gap-2">
            <span className="tabular">
              {checked} / {rows.length} messages checked
            </span>
            · topic <HashScanLink kind="topic" id={verify?.topic ?? ""} />
            {verify && live instanceof Map && <span className="text-allow">· hashes computed in your browser</span>}
            {live === "failed" && <span className="text-warn">· showing the server's check instead</span>}
          </p>
        </div>
        <div className="h-px bg-line" aria-hidden>
          <motion.div
            animate={{ width: `${pctDone}%` }}
            transition={{ duration: 0.28, ease: "linear" }}
            className={cn("h-px", finished && bad ? "bg-block" : finished ? "bg-allow" : "bg-accent")}
          />
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <PanelHead label="topic messages" />
        <ol className="divide-y divide-line">
          {rows.map((r, i) => {
            const s = stateOf(i);
            return (
              <motion.li
                key={`${r.seq}-${r.type}-${r.juror ?? ""}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: s === "waiting" ? 0.4 : 1 }}
                transition={{ duration: 0.3 }}
                className={cn("relative overflow-hidden transition-colors duration-300", s === "edited" && "bg-block-dim", s === "checking" && "scanning bg-raised")}
              >
                <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                  <span className="label w-10 shrink-0 tabular">#{r.seq}</span>
                  <span className={cn("label w-20 shrink-0", r.type === "result" ? (decision.status === "allowed" ? "text-allow" : "text-block") : "text-muted")}>
                    {r.type}
                  </span>
                  {r.juror && <span className="label w-16 shrink-0 text-fg">{r.juror.split(".")[0]}</span>}
                  <span className="min-w-0 flex-1 font-mono text-[11px] text-muted">{r.summary}</span>
                  <span className="w-32 shrink-0 text-right">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={s}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className={cn(
                          "label inline-block",
                          s === "match" && "text-allow",
                          s === "edited" && "text-block",
                          s === "checking" && "text-accent",
                        )}
                      >
                        {s === "waiting" && "queued"}
                        {s === "checking" && "checking…"}
                        {s === "match" && "✓ matches hedera"}
                        {s === "edited" && "✗ edited"}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </div>
                <AnimatePresence>
                  {(s === "match" || s === "edited") && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="relative grid gap-1.5 overflow-hidden px-5 pb-3 sm:grid-cols-2 sm:pl-[4.5rem]"
                    >
                      <p className="flex items-center gap-3">
                        <span className="label w-14 shrink-0">hedera</span>
                        <Hash value={r.hash} label="Hedera hash" />
                      </p>
                      <p className="flex items-center gap-3">
                        <span className="label w-14 shrink-0">database</span>
                        <Hash value={r.dbHash} label="database hash" className={r.hash !== r.dbHash ? "text-block" : undefined} />
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ol>
      </Panel>
    </div>
  );
}
