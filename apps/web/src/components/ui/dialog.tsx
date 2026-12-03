"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** Native <dialog>: focus trap, Escape to close and backdrop come from the browser. */
export function Dialog({ open, onClose, title, description, children }: { open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="dialog-title"
      className="panel m-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div>
          <h2 id="dialog-title" className="headline text-lg">
            {title}
          </h2>
          {description && <p className="mt-2 text-[13px] leading-relaxed text-muted">{description}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-faint transition hover:bg-raised hover:text-fg">
          <X className="size-4" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}
