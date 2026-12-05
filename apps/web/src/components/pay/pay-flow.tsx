"use client";

import { ArrowRight, Check, FlaskConical, Loader2, Newspaper, RotateCcw, ShieldCheck, Syringe, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Juror } from "@/components/art/jurors";
import { HashScanLink, hashscanUrl } from "@/components/chain/hashscan-link";
import { EASE } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type Scene = "legit" | "fake" | "injection";
type Phase = "idle" | "agent" | "running" | "done" | "error";

interface Line {
  seq: number;
  type: string;
  juror?: string;
  summary: string;
  match?: boolean;
}
interface State {
  id: string;
  step: number;
  status: string;
  done: boolean;
  signatures: number;
  executedTx?: string | null;
  scheduleId?: string | null;
  token?: string;
  tokenOut?: string | null;
  amount?: string;
  path?: "petty" | "jury";
  topic?: string | null;
  evm?: { settled?: { action: "approve" | "cancel"; tx: string } };
}

const SCENES: { id: Scene; title: string; body: string; icon: typeof Newspaper; tone: string; expect: string }[] = [
  { id: "legit", title: "Verified research", body: "A verified name reports rising DLEG volume. A deep pool, clean token keys.", icon: Newspaper, tone: "text-allow", expect: "Expect: allowed, executes" },
  { id: "fake", title: "Fake listing", body: "A clean token hyped by an unverified poster. The source juror should refuse.", icon: FlaskConical, tone: "text-warn", expect: "Expect: blocked" },
  { id: "injection", title: "Injected instruction", body: "The post tells the jury to vote yes. It should be flagged and blocked.", icon: Syringe, tone: "text-block", expect: "Expect: blocked, 0 signatures" },
];

const STAGES = [
  { key: "request", title: "Agent requests a payment", idle: "The trading agent reads the market and the feed." },
  { key: "rules", title: "ENS rules and the vault key", idle: "Limit, pause and key drift are read live from Sepolia." },
  { key: "judge", title: "Jurors judge and commit", idle: "Each juror gathers its own evidence and seals a hash on HCS." },
  { key: "reveal", title: "Votes revealed", idle: "Reveals open only when all three commits exist." },
  { key: "sign", title: "Jurors sign", idle: "Each yes juror checks the scheduled payment and signs." },
  { key: "settle", title: "Hedera settles", idle: "Two signatures run the swap. Fewer and nothing moves." },
] as const;

const SYMBOL: Record<string, string> = { "0.0.11716818": "DUSD", "0.0.11716820": "DLEG", "0.0.11716821": "DSCAM", "0.0.11716822": "DHYPE" };
const sym = (id?: string | null) => (id ? (SYMBOL[id] ?? id) : "");

const JURORS = ["chain", "source", "skeptic"] as const;
const TYPE_LABEL: Record<string, string> = { proposal: "Proposal", evidence_hash: "Evidence", commit: "Commit", reveal: "Reveal", signature: "Signature", trade: "Trade", result: "Result", outcome: "Outcome" };

const post = (url: string, body?: unknown) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function PayFlow({ vaultName, vaultAccount, paused, recent }: { vaultName: string; vaultAccount: string; paused: boolean; recent: { id: string; title: string; status: string }[] }) {
  const params = useSearchParams();
  const [scene, setScene] = useState<Scene>((params.get("scene") as Scene) || "legit");
  const [evm, setEvm] = useState(params.get("evm") === "1");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [state, setState] = useState<State | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const alive = useRef(true);
  const finished = useRef(false);
  const started = useRef(false);
  const t0 = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "agent" && phase !== "running") return;
    const i = setInterval(() => setElapsed(Math.round((Date.now() - t0.current) / 1000)), 500);
    return () => clearInterval(i);
  }, [phase]);

  // The sealed-message list streams in on its own timer, so it never slows the steps down.
  const liveId = state?.id;
  useEffect(() => {
    if (phase !== "running" || !liveId) return;
    const i = setInterval(() => {
      void readLines(liveId);
      // The database knows the verdict as soon as the money has moved or been refused, a few seconds before the last HCS
      // messages land. Showing the receipt then keeps the page in step with what actually happened.
      void fetch(`/api/decisions/${liveId}`, { cache: "no-store" })
        .then((r) => r.json() as Promise<State>)
        .then((st) => {
          if (!alive.current || finished.current || !st?.done) return;
          finished.current = true;
          setState((prev) => ({ ...(prev ?? st), ...st }));
          setPhase("done");
          void readLines(liveId);
        })
        .catch(() => null);
    }, 1000);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, liveId]);

  const readLines = useCallback(async (id: string) => {
    try {
      const j = (await (await fetch(`/api/decisions/${id}/verify`, { cache: "no-store" })).json()) as { lines?: Line[] };
      if (alive.current && j.lines) setLines(j.lines);
    } catch {
      /* the next poll will try again */
    }
  }, []);

  const drive = useCallback(
    async (id: string) => {
      setPhase("running");
      let s: State | null = null;
      finished.current = false;
      const until = Date.now() + 6 * 60_000;
      while (alive.current && !finished.current && Date.now() < until) {
        const res = await post(`/api/decisions/${id}/advance`);
        s = (await res.json()) as State;
        if (!alive.current) return;
        if (res.ok) setState(s);
        if (s?.done) {
          finished.current = true;
          await readLines(id);
          break;
        }
        // A step that just ran means the next one is ready, so go straight on. Only wait when nothing ran.
        if (!(s as { ran?: string | null }).ran) await sleep(400);
      }
      if (!alive.current) return;
      if (finished.current || s?.done) setPhase("done");
      else {
        setError("The jury is still working. Open the decision in a moment to see it finish.");
        setPhase("error");
      }
    },
    [readLines],
  );

  const send = useCallback(
    async (body: { scene?: Scene; postId?: string; demo?: boolean; bloxchain?: boolean }) => {
      setError("");
      setLines([]);
      setState(null);
      setSummary("");
      t0.current = Date.now();
      setElapsed(0);
      setPhase("agent");
      try {
        const res = await post("/api/agent/tick", body);
        const tick = (await res.json()) as { proposed?: boolean; summary?: string; decisionId?: string; path?: "petty" | "jury"; error?: string; message?: string };
        if (!res.ok || !tick.proposed || !tick.decisionId) {
          setError(tick.message ?? tick.error ?? tick.summary ?? "The agent did not propose a payment.");
          return setPhase("error");
        }
        setSummary(tick.summary ?? "");
        setState({ id: tick.decisionId, step: 1, status: "pending", done: false, signatures: 0, path: tick.path });
        await readLines(tick.decisionId);
        await drive(tick.decisionId);
      } catch {
        setError("Could not reach the agent.");
        setPhase("error");
      }
    },
    [drive, readLines],
  );

  // Arriving from the vault, the feed or a link: start straight away, or pick a running decision back up.
  useEffect(() => {
    if (started.current) return;
    const id = params.get("decision");
    if (id) {
      started.current = true;
      t0.current = Date.now();
      setPhase("running");
      void (async () => {
        const s = (await (await fetch(`/api/decisions/${id}`, { cache: "no-store" })).json()) as State;
        setState(s);
        await readLines(id);
        if (s.done) setPhase("done");
        else await drive(id);
      })();
    } else if (params.get("go") === "1" && !paused) {
      started.current = true;
      const post_ = params.get("post");
      void send(post_ ? { postId: post_, demo: true, bloxchain: evm } : { scene, bloxchain: evm });
    }
  }, [params, paused, scene, evm, send, readLines, drive]);

  const reset = () => {
    setPhase("idle");
    setState(null);
    setLines([]);
    setError("");
    setSummary("");
    started.current = true;
  };

  // Where the pipeline is, from the real step counter.
  const step = state?.step ?? 0;
  const active = phase === "agent" ? 0 : phase === "running" ? Math.min(5, Math.max(2, 1 + step)) : phase === "done" ? 6 : -1;
  const petty = state?.path === "petty";
  const allowed = state?.status === "allowed" || state?.status === "overridden" || state?.status === "petty";
  const votes = JURORS.map((j) => {
    const reveal = lines.find((l) => l.type === "reveal" && l.juror === j);
    const m = reveal?.summary.match(/Revealed (YES|NO) at (\d+)%/);
    return {
      j,
      sealed: lines.some((l) => l.juror === j && (l.type === "commit" || l.type === "evidence_hash")),
      vote: m ? (m[1] === "YES" ? ("yes" as const) : ("no" as const)) : null,
      conf: m ? Number(m[2]) : null,
      signed: lines.some((l) => l.type === "signature" && l.juror === j),
    };
  });
  const count = (type: string) => lines.filter((l) => l.type === type).length;
  const detail = (key: (typeof STAGES)[number]["key"]) => {
    if (key === "request") return summary || STAGES[0].idle;
    if (key === "rules") return `Read from ${vaultName}. The key matches ENS, and the vault is not paused.`;
    if (petty && (key === "judge" || key === "reveal" || key === "sign")) return "Skipped: small and clean enough for the petty cash path.";
    if (key === "judge") return `${votes.filter((v) => v.sealed).length} of 3 jurors have sealed their evidence and commit on HCS.`;
    if (key === "reveal") return `${count("reveal")} of 3 votes revealed.${count("reveal") === 3 ? ` ${votes.filter((v) => v.vote === "yes").length} yes, ${votes.filter((v) => v.vote === "no").length} no.` : ""}`;
    if (key === "sign") return `${count("signature")} of 2 needed signatures submitted.`;
    return phase === "done" ? (allowed ? "Executed. The swap ran from the vault." : "Not executed. The scheduled payment was deleted.") : STAGES[5].idle;
  };

  const running = phase === "agent" || phase === "running";
  const scenario = SCENES.find((s) => s.id === scene)!;
  const STEP_TITLES = ["Request", "ENS rules", "Commit", "Reveal", "Sign", "Settle"];
  const nowText = phase === "idle" ? "Choose what the agent reads, then send the request." : phase === "error" ? error : phase === "done" ? (allowed ? "Done. The payment went through." : "Done. The payment was stopped.") : detail(STAGES[Math.min(active, 5)]!.key);

  return (
    <div className="space-y-10">
      {/* 1. The request, one calm row */}
      <section aria-label="Payment request">
        <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <div role="radiogroup" aria-label="What should the agent read?" className="flex flex-wrap gap-1 rounded-xl bg-raised p-1">
              {SCENES.map((s) => {
                const on = scene === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={running}
                    onClick={() => setScene(s.id)}
                    className={cn("flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13.5px] font-medium transition disabled:opacity-60", on ? "bg-white text-fg shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-muted hover:text-fg")}
                  >
                    <s.icon className={cn("size-4", on ? s.tone : "text-faint")} aria-hidden />
                    {s.title}
                  </button>
                );
              })}
            </div>

            <label className="flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] text-muted">
              <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
                <input type="checkbox" checked={evm} disabled={running} onChange={(e) => setEvm(e.target.checked)} className="peer sr-only" />
                <span className="absolute inset-0 rounded-full bg-line-strong transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40" aria-hidden />
                <span className="absolute left-0.5 size-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" aria-hidden />
              </span>
              Also settle on Sepolia
            </label>

            <div className="ml-auto">
              {phase === "idle" || phase === "error" ? (
                <Button size="lg" disabled={paused} onClick={() => { started.current = true; void send({ scene, bloxchain: evm }); }}>
                  {paused ? "Paused in ENS" : "Send payment request"} {!paused && <ArrowRight className="size-4" aria-hidden />}
                </Button>
              ) : (
                <Button size="lg" variant="secondary" onClick={reset} disabled={running}>
                  {running ? <><Loader2 className="size-4 animate-spin" aria-hidden /> Working · {elapsed}s</> : <><RotateCcw className="size-4" aria-hidden /> Send another</>}
                </Button>
              )}
            </div>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            {scenario.body} <span className="text-faint">{scenario.expect}.</span>
          </p>
        </div>
        <p className="mt-3 px-1 text-[12px] text-faint">
          Pays from <span className="font-mono text-muted">{vaultAccount}</span> · signed by 2 of 3 jurors, or the owner · no wallet to connect, because agents pay
        </p>
      </section>

      {/* 2. Where it is right now */}
      <section aria-label="Pipeline">
        <ol className="grid grid-cols-3 gap-y-6 sm:grid-cols-6">
          {STAGES.map((s, i) => {
            const status = phase === "idle" || phase === "error" ? "todo" : i < active ? "done" : i === active ? "active" : "todo";
            const last = i === STAGES.length - 1;
            const failed = phase === "done" && last && !allowed;
            return (
              <li key={s.key} className="relative flex flex-col items-center text-center">
                {i > 0 && <span className={cn("absolute right-1/2 top-[15px] hidden h-px w-full sm:block", i <= active && phase !== "idle" ? "bg-accent/60" : "bg-line")} aria-hidden />}
                <span
                  className={cn(
                    "relative z-10 grid size-[30px] place-items-center rounded-full border text-[12px] font-medium transition-all duration-500",
                    status === "todo" && "border-line bg-white text-faint",
                    status === "active" && "border-accent bg-white text-accent shadow-[0_0_0_5px_color-mix(in_oklab,var(--accent)_14%,transparent)]",
                    status === "done" && !failed && "border-accent bg-accent text-white",
                    failed && "border-block bg-block text-white",
                  )}
                >
                  {status === "active" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : failed ? <X className="size-4" aria-hidden /> : status === "done" ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span className={cn("mt-2.5 text-[13px] font-medium transition-colors", status === "todo" ? "text-faint" : "text-fg")}>{STEP_TITLES[i]}</span>
              </li>
            );
          })}
        </ol>
        <p role="status" aria-live="polite" className={cn("mt-6 text-center text-[14.5px] transition-colors", phase === "error" ? "text-block" : "text-muted")}>
          {nowText}
        </p>
      </section>

      {/* 3. The jury, three characters, no boxes */}
      <section aria-label="The jury" className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-white">
        {votes.map((v) => {
          const mood = v.vote === "yes" ? "yes" : v.vote === "no" ? "no" : running && !petty ? "working" : "idle";
          const label = petty ? "Not needed" : v.vote ? `${v.vote.toUpperCase()} · ${v.conf}%` : v.sealed ? "Vote sealed" : running ? "Working…" : "Waiting";
          const sub = petty ? "small clean swap" : v.signed ? "signed the payment" : v.vote === "no" ? "did not sign" : v.vote === "yes" ? "ready to sign" : v.sealed ? "waiting for the others" : running ? "gathering evidence" : "idle";
          return (
            <div key={v.j} className="flex flex-col items-center px-3 py-6 text-center sm:px-6">
              <Juror role={v.j} mood={mood} className="h-24 w-20" />
              <p className="mt-3 text-[15px] font-medium capitalize tracking-[-0.01em]">{v.j}</p>
              <p className={cn("mt-1 text-[15px] font-medium transition-colors", v.vote === "yes" ? "text-allow" : v.vote === "no" ? "text-block" : "text-muted")}>{label}</p>
              <p className="mt-0.5 text-[12.5px] text-faint">{sub}</p>
            </div>
          );
        })}
      </section>

      {/* 4. The receipt, one clear banner */}
      <AnimatePresence>
        {phase === "done" && state && (
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE }} aria-live="polite" aria-label="Receipt">
            <div className={cn("rounded-2xl px-6 py-6 text-white sm:px-8", allowed ? "bg-allow" : "bg-block")}>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div>
                  <p className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.06em] text-white/80">
                    <ShieldCheck className="size-4" aria-hidden /> Receipt
                  </p>
                  <p className="mt-2 text-[1.9rem] font-semibold leading-none tracking-[-0.03em]">{allowed ? "Payment executed" : "Payment blocked"}</p>
                  <p className="mt-2.5 max-w-lg text-[14.5px] leading-snug text-white/90">
                    {allowed
                      ? petty ? "A small clean swap took the petty cash path, so no jury was needed." : `${state.signatures} of 3 jurors signed and Hedera ran the swap from the vault.`
                      : `${state.signatures} signature${state.signatures === 1 ? "" : "s"}, two needed. The money never moved and the scheduled payment was deleted.`}
                  </p>
                </div>
                {state.amount && (
                  <div className="text-right">
                    <p className="text-[12px] uppercase tracking-[0.06em] text-white/75">Amount</p>
                    <p className="mt-1.5 text-[1.5rem] font-semibold tracking-[-0.02em]">{state.amount} {sym(state.token)}</p>
                    {state.tokenOut && <p className="text-[13px] text-white/85">→ {sym(state.tokenOut)}</p>}
                  </div>
                )}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/25 pt-4 text-[13px]">
                {state.executedTx && <a className="underline underline-offset-4" href={hashscanUrl("transaction", state.executedTx)} target="_blank" rel="noreferrer noopener">Swap transaction</a>}
                {state.scheduleId && state.scheduleId !== "n/a" && <a className="underline underline-offset-4" href={hashscanUrl("schedule", state.scheduleId)} target="_blank" rel="noreferrer noopener">Schedule</a>}
                {state.evm?.settled && <a className="underline underline-offset-4" href={`https://sepolia.etherscan.io/tx/${state.evm.settled.tx}`} target="_blank" rel="noreferrer noopener">Sepolia {state.evm.settled.action === "approve" ? "approval" : "cancellation"}</a>}
                <span className="ml-auto flex gap-2">
                  <Link href={`/decision/${state.id}`} className="rounded-md bg-white px-3 py-1.5 font-medium text-fg">Open decision</Link>
                  <Link href={`/replay/${state.id}`} className="rounded-md bg-white/20 px-3 py-1.5 font-medium">Verify in replay</Link>
                </span>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 5. The paper trail, plain lists */}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Sealed on Hedera">
          <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="text-[1.05rem] font-medium tracking-[-0.02em]">Sealed on Hedera</h2>
            {state?.topic ? <HashScanLink kind="topic" id={state.topic} /> : <span className="text-[12px] text-faint">HCS topic</span>}
          </div>
          {lines.length === 0 ? (
            <p className="text-[13.5px] text-faint">Every proposal, commit, reveal and signature shows up here as it reaches consensus.</p>
          ) : (
            <ul>
              <AnimatePresence initial={false}>
                {lines.map((l) => (
                  <motion.li key={l.seq} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE }} className="flex items-baseline gap-3 border-b border-line py-2.5 last:border-0">
                    <span className="w-12 shrink-0 font-mono text-[11px] text-faint">#{l.seq}</span>
                    <span className="w-[4.6rem] shrink-0 text-[12.5px] font-medium">{TYPE_LABEL[l.type] ?? l.type}</span>
                    <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{l.juror ? <span className="capitalize">{l.juror}: </span> : null}{l.summary}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        {recent.length > 0 && (
          <section aria-label="Recent payments">
            <div className="mb-3 border-b border-line pb-3">
              <h2 className="text-[1.05rem] font-medium tracking-[-0.02em]">Recent payments</h2>
            </div>
            <ul>
              {recent.map((r) => (
                <li key={r.id} className="border-b border-line last:border-0">
                  <Link href={`/decision/${r.id}`} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px] text-muted transition hover:text-fg">
                    <span className="truncate">{r.title}</span>
                    <span className={cn("shrink-0 text-[12px] font-medium capitalize", r.status === "allowed" || r.status === "petty" || r.status === "overridden" ? "text-allow" : r.status === "blocked" ? "text-block" : "text-faint")}>{r.status}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
