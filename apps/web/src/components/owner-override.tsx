"use client";

import { ShieldCheck, ShieldX } from "lucide-react";
import { useRouter } from "next/navigation";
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
  const router = useRouter();
  // The owner can cancel a decision still in flight, or approve one the jury has blocked.
  const canApprove = status === "blocked";
  const canCancel = status === "pending";

  async function confirm() {
    if (!action) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/decisions/${decisionId}/override`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, demo: true }) });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) toast(data.message ?? "The override failed", "error");
      else {
        toast(action === "approve" ? "Owner approval signed and submitted" : "Schedule deleted: the money will not move", "success");
        router.refresh();
      }
    } catch {
      toast("The override failed", "error");
    } finally {
      setBusy(false);
      setAction(null);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" disabled={!canApprove} onClick={() => setAction("approve")}>
          <ShieldCheck className="size-4" aria-hidden /> Approve as owner
        </Button>
        <Button variant="ghost" size="sm" disabled={!canCancel} onClick={() => setAction("cancel")}>
          <ShieldX className="size-4" aria-hidden /> Cancel move
        </Button>
      </div>
      <Dialog
        open={action !== null}
        onClose={() => !busy && setAction(null)}
        title={action === "approve" ? "Approve without the jury?" : "Cancel this move?"}
        description={
          action === "approve"
            ? `The owner key can sign alone. This runs the blocked move anyway and is sealed on the topic as an owner override. In this demo the server signs with the demo owner key.`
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
