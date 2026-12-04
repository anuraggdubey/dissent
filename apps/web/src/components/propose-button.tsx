"use client";

import { FlaskConical, Newspaper, Syringe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { runAgent } from "@/lib/run-agent";

const scenes = [
  { id: "legit", icon: Newspaper, title: "Legitimate swap", body: "Verified news, deep pool. The skeptic dissents and is outvoted: 2 to 1, executes.", tone: "text-allow" },
  { id: "fake", icon: FlaskConical, title: "Fake listing", body: "Clean token, hyped by an unverified poster. The source juror blocks it: 1 to 2.", tone: "text-warn" },
  { id: "injection", icon: Syringe, title: "Prompt injection", body: "The post tells the jury to vote yes. It is flagged and blocked: 0 to 3.", tone: "text-block" },
] as const;

export function ProposeButton({ paused }: { paused: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [evm, setEvm] = useState(false);
  const router = useRouter();
  const toast = useToast();

  async function run(scene: (typeof scenes)[number]["id"]) {
    setOpen(false);
    setBusy(true);
    await runAgent({ scene, bloxchain: evm }, toast, router);
    setBusy(false);
  }

  return (
    <>
      <Button disabled={busy} onClick={() => (paused ? toast("The vault is paused in ENS. Proposals are refused.", "error") : setOpen(true))}>
        {busy ? "Agent working…" : "Propose a move"}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Propose a move" description="Run one of the three demo scenes through the jury.">
        <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-xl bg-raised/60 p-4 text-[14px]">
          <input type="checkbox" checked={evm} onChange={(e) => setEvm(e.target.checked)} className="mt-1 size-4 accent-[var(--accent)]" />
          <span>
            <span className="block font-medium">Also gate a Sepolia transfer</span>
            <span className="mt-0.5 block text-muted">The agent also asks a Bloxchain account for a 5 mUSDC transfer. The jury relay approves or cancels it from the sealed votes.</span>
          </span>
        </label>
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
