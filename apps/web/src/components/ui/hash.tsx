"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { shorten } from "@/lib/format";
import { useToast } from "./toast";

/** A hash or ID in monospace with a copy button. Shortened by default, full on hover/title. */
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
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-raised px-2 py-1 font-mono text-xs", className)}>
      <span className={cn("min-w-0", full ? "break-all" : "truncate")} title={value}>
        {full ? value : shorten(value)}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label ?? "value"}`}
        className="shrink-0 rounded p-0.5 text-muted transition hover:text-fg"
      >
        {copied ? <Check className="size-3.5 text-allow" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  );
}

export function CodeBlock({ children, className }: { children: string; className?: string }) {
  return (
    <pre className={cn("overflow-x-auto rounded-xl border border-line bg-raised p-4 font-mono text-xs leading-relaxed", className)}>
      <code>{children}</code>
    </pre>
  );
}
