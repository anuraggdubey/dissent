"use client";

import { ShieldCheck, ShieldX } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

type Action = "approve" | "cancel";

/** The owner key can always act alone. Every override is a deliberate two-step action. */
export function OwnerOverride({ decisionId, status }: { decisionId: string; status: string }) {
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const disabled = status === "allowed" || status === "petty";

  async function confirm() {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 900)); // replaced by the signed override request
    setBusy(false);
    setAction(null);
    toast(action === "approve" ? "Owner approval signed and submitted" : "Schedule deleted: the money will not move", "success");
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" disabled={disabled} onClick={() => setAction("approve")}>
          <ShieldCheck className="size-4" aria-hidden /> Approve as owner
        </Button>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setAction("cancel")}>
          <ShieldX className="size-4" aria-hidden /> Cancel move
        </Button>
      </div>
      <Dialog
        open={action !== null}
        onClose={() => !busy && setAction(null)}
        title={action === "approve" ? "Approve without the jury?" : "Cancel this move?"}
        description={
          action === "approve"
            ? `The owner key can sign alone. This bypasses the jury's verdict on ${decisionId} and is recorded on the topic as an override.`
            : `The scheduled transaction for ${decisionId} will be deleted. Nothing moves, and the cancellation is recorded on the topic.`
        }
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setAction(null)} disabled={busy}>
            Keep as is
          </Button>
          <Button variant={action === "approve" ? "primary" : "danger"} onClick={confirm} disabled={busy}>
            {busy ? "Signing…" : action === "approve" ? "Sign and approve" : "Delete schedule"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
