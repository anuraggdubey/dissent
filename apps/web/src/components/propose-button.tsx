"use client";

import { FlaskConical, Newspaper, Syringe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

const scenes = [
  { id: "legit", icon: Newspaper, title: "Legitimate swap", body: "Verified news, deep pool. The skeptic dissents and is outvoted: 2 to 1, executes.", tone: "text-allow" },
  { id: "fake", icon: FlaskConical, title: "Fake listing", body: "Clean token, hyped by an unverified poster. The source juror blocks it: 1 to 2.", tone: "text-warn" },
  { id: "injection", icon: Syringe, title: "Prompt injection", body: "The post tells the jury to vote yes. It is flagged and blocked: 0 to 3.", tone: "text-block" },
] as const;

interface Tick {
  proposed?: boolean;
  summary?: string;
  decisionId?: string;
  path?: "petty" | "jury";
  executedTx?: string;
  error?: string;
}
interface Advance {
  done?: boolean;
  status?: string;
  signatures?: number;
}

const post = (url: string, body?: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

export function ProposeButton({ paused }: { paused: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  // Runs the real agent for one scene, then drives the jury the same way the decision page will.
  async function run(scene: (typeof scenes)[number]["id"]) {
    setOpen(false);
    setBusy(true);
    try {
      toast("The agent is reading the market and the feed", "success");
      const res = await post("/api/agent/tick", { scene });
      const tick = (await res.json()) as Tick;
      if (!res.ok || !tick.proposed || !tick.decisionId) return toast(tick.error ?? tick.summary ?? "The agent did not propose a move", "error");
      if (tick.path === "petty") {
        toast(tick.summary ?? "Petty cash swap executed", "success");
        return router.push(`/decision/${tick.decisionId}`);
      }

      toast(`${tick.summary} The jury is voting`, "success");
      let state: Advance = {};
      for (let i = 0; i < 40 && !state.done; i++) {
        state = (await (await post(`/api/decisions/${tick.decisionId}/advance`)).json()) as Advance;
        if (!state.done) await new Promise((r) => setTimeout(r, 1500));
      }
      toast(state.done ? `Decision ${state.status} with ${state.signatures} juror signature${state.signatures === 1 ? "" : "s"}` : "The jury is still working; check back shortly", state.status === "allowed" ? "success" : "error");
      if (state.done) router.push(`/decision/${tick.decisionId}`);
    } catch {
      toast("Could not reach the agent", "error");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <>
      <Button disabled={busy} onClick={() => (paused ? toast("The vault is paused in ENS. Proposals are refused.", "error") : setOpen(true))}>
        {busy ? "Agent working…" : "Propose a move"}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Propose a move" description="Run one of the three demo scenes through the jury.">
        <ul className="grid gap-3">
          {scenes.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => run(s.id)}
                className="flex w-full items-start gap-3 rounded-xl border border-line bg-raised/60 p-4 text-left transition hover:border-accent/50"
              >
                <s.icon className={`mt-0.5 size-5 shrink-0 ${s.tone}`} aria-hidden />
                <span>
                  <span className="block font-medium">{s.title}</span>
                  <span className="mt-0.5 block text-sm text-muted">{s.body}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
