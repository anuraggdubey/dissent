"use client";

import { FlaskConical, Newspaper, Syringe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

const scenes = [
  { id: "d-91e0d5", icon: Newspaper, title: "Legitimate swap", body: "Verified news, deep pool. The skeptic dissents and is outvoted: 2 to 1, executes.", tone: "text-allow" },
  { id: "d-7f3a91", icon: FlaskConical, title: "Fake listing", body: "Clean token, hyped by an unverified poster. The source juror blocks it: 1 to 2.", tone: "text-warn" },
  { id: "d-2b84c0", icon: Syringe, title: "Prompt injection", body: "The post tells the jury to vote yes. It is flagged and blocked: 0 to 3.", tone: "text-block" },
];

export function ProposeButton({ paused }: { paused: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const toast = useToast();

  return (
    <>
      <Button onClick={() => (paused ? toast("The vault is paused in ENS. Proposals are refused.", "error") : setOpen(true))}>Propose a move</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Propose a move" description="Run one of the three demo scenes through the jury.">
        <ul className="grid gap-3">
          {scenes.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  toast("Proposal submitted to the jury", "success");
                  router.push(`/decision/${s.id}?live=1`);
                }}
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
