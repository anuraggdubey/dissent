"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { DocNav } from "./doc-nav";

/** Below lg the tree collapses into a disclosure above the article. */
export function DocMobileNav({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-6 rounded-xl border border-line bg-white lg:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-3 text-[14px] font-medium">
        <span><span className="text-faint">Docs / </span>{title}</span>
        <ChevronDown className={`size-4 text-faint transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-line p-4">
          <DocNav onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
