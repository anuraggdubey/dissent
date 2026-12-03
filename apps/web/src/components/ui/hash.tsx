"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { shorten } from "@/lib/format";
import { useToast } from "./toast";

/** A hash or ID in monospace with a copy button. */
export function Hash({ value, full, className, label }: { value: string; full?: boolean; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast(`${label ?? "Value"} copied`, "success");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast("Could not copy", "error");
    }
  }

  return (
    <span className={cn("group inline-flex max-w-full items-center gap-1.5 font-mono text-[11px] text-muted", className)}>
      <span className={cn("min-w-0", full ? "break-all" : "truncate")} title={value}>
        {full ? value : shorten(value)}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label ?? "value"}`}
        className="shrink-0 text-faint opacity-0 transition group-hover:opacity-100 hover:text-fg focus-visible:opacity-100"
      >
        {copied ? <Check className="size-3 text-allow" /> : <Copy className="size-3" />}
      </button>
    </span>
  );
}

export function CodeBlock({ children, className }: { children: string; className?: string }) {
  return (
    <pre className={cn("overflow-x-auto rounded-lg border border-line bg-canvas p-4 font-mono text-[11px] leading-relaxed text-muted", className)}>
      <code>{children}</code>
    </pre>
  );
}
