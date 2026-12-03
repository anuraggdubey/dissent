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
      className={cn("panel rounded-2xl", spotlight && "spotlight", className)}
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

/** Section head in the datasheet voice: `// LABEL` with a rule running to the edge. */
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
    <div className={cn("flex items-center gap-4 border-b border-line bg-raised/40 px-5 py-3.5", className)}>
      <span className="label shrink-0">
        <span className="text-line-strong">// </span>
        {label}
      </span>
      <span className="h-px flex-1 bg-line" aria-hidden />
      {action}
    </div>
  );
}

/** One row of a spec table: mono label left, value right, hairline below. */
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
    <div className={cn("flex items-center justify-between gap-4 border-b border-line px-5 py-3 transition-colors last:border-0 hover:bg-raised/50", className)}>
      <dt className="label">{label}</dt>
      <dd className={cn("tabular min-w-0 text-right text-[13px] text-fg", mono && "font-mono")}>{value}</dd>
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
    <header className="mb-10 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="label mb-4 text-accent">
          <span className="text-line-strong">// </span>
          {label}
        </p>
        <h1 className="display text-[clamp(2.25rem,6vw,3.5rem)]">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">{children}</div>}
      </div>
      {action}
    </header>
  );
}
