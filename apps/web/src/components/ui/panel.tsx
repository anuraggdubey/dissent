"use client";

import { useRef } from "react";
import { cn } from "@/lib/cn";

/** A hairline plate with a lit top edge. The only container in the system. */
export function Panel({
  className,
  spotlight,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { spotlight?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      className={cn("panel", spotlight && "spotlight", className)}
      onPointerMove={
        spotlight
          ? (e) => {
              const r = ref.current?.getBoundingClientRect();
              if (!r) return;
              ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
              ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
            }
          : undefined
      }
      {...rest}
    />
  );
}

/** Card heading: a plain sentence-case title, with an optional action on the right. */
export function PanelHead({
  label,
  action,
  className,
}: {
  label: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pb-1.5 pt-4 sm:px-5 sm:pt-5", className)}>
      <h2 className="text-[15px] font-medium tracking-[-0.02em] first-letter:uppercase">{label}</h2>
      {action}
    </div>
  );
}

/** One row of a spec table: plain label left, value right, hairline below. */
export function SpecRow({
  label,
  value,
  mono = true,
  className,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-4 border-b border-line px-5 py-3 last:border-0", className)}>
      <dt className="cap">{label}</dt>
      <dd className={cn("tabular min-w-0 text-right text-[14px] text-fg", mono && "font-mono text-[13px]")}>{value}</dd>
    </div>
  );
}

export function SpecTable({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("", className)}>{children}</dl>;
}

/** Page heading block, datasheet style. */
export function PageHead({
  label,
  title,
  children,
  action,
}: {
  label: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="cap mb-3 text-accent">{label}</p>
        <h1 className="text-[clamp(1.5rem,4vw,2rem)] font-medium leading-tight tracking-[-0.035em]">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">{children}</div>}
      </div>
      {action}
    </header>
  );
}
