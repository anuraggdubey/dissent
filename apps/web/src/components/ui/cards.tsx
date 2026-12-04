"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * The card system, drawn from four references:
 *  - a full-bleed visual band on top of the card, with corner metadata (Object Study)
 *  - an eyebrow label above an oversized title (editorial / Motion Grid)
 *  - a round token straddling the visual-to-content seam (media card)
 *  - a coloured action band pinned to the foot (Object Study, pricing)
 */

function useSpot() {
  const ref = useRef<HTMLDivElement>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return { ref, onPointerMove };
}

/** Full-bleed image band with labels in the top corners. */
export function VisualBand({
  src,
  left,
  right,
  height = "h-40",
  children,
  className,
}: {
  src: string;
  left?: string;
  right?: string;
  height?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden bg-raised", height, className)}>
      <Image src={src} alt="" fill sizes="(max-width:1024px) 100vw, 420px" className="object-cover opacity-70 transition-transform duration-700 group-hover:scale-[1.04]" />
      <span className="absolute inset-0 bg-gradient-to-b from-canvas/20 via-transparent to-surface" />
      {(left || right) && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3">
          {left && <span className="text-[12px] font-medium text-fg/85 first-letter:uppercase">{left}</span>}
          {right && <span className="tabular text-[12px] font-medium text-fg/85">{right}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * Media card: visual band, a token straddling the seam, eyebrow, oversized
 * title, then a footer row. Used for the jurors on the landing page.
 */
export function MediaCard({
  href,
  image,
  indexLabel,
  cornerLabel,
  eyebrow,
  title,
  points,
  footer,
  token,
  className,
}: {
  href?: string;
  image: string;
  indexLabel?: string;
  cornerLabel?: string;
  eyebrow: string;
  title: string;
  points?: string[];
  footer?: React.ReactNode;
  token?: React.ReactNode;
  className?: string;
}) {
  const { ref, onPointerMove } = useSpot();

  const body = (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      className={cn(
        "spotlight group relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface transition-colors duration-300 hover:border-line-strong",
        className,
      )}
    >
      <VisualBand src={image} left={indexLabel} right={cornerLabel} />

      {token && (
        <div className="relative z-10 -mt-6 px-5">
          <div className="grid size-12 place-items-center rounded-full border border-line bg-raised shadow-[0_8px_24px_-8px_rgb(0_0_0/0.9)]">{token}</div>
        </div>
      )}

      <div className={cn("flex flex-1 flex-col px-5 pb-5", token ? "pt-4" : "pt-5")}>
        <p className="cap text-accent first-letter:uppercase">{eyebrow}</p>
        <h3 className="mt-2 text-[1.25rem] font-medium leading-tight tracking-[-0.03em]">{title}</h3>

        {points && (
          <ul className="mt-5 space-y-2.5">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[14px] leading-snug text-muted">
                <span className="mt-[7px] size-1 shrink-0 rounded-full bg-faint" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        )}

        {footer && <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 text-[13px]">{footer}</div>}
      </div>
    </div>
  );

  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

/**
 * Split card: a visual half and a content half, with an accent action band
 * pinned to the foot of the content side.
 */
export function SplitCard({
  image,
  topLeft,
  topRight,
  eyebrow,
  title,
  children,
  action,
  className,
}: {
  image: string;
  topLeft?: string;
  topRight?: string;
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
  action?: { label: string; note?: string; href: string };
  className?: string;
}) {
  return (
    <div className={cn("grid overflow-hidden rounded-3xl border border-line bg-surface lg:grid-cols-[1.05fr_1fr]", className)}>
      <div className="group relative min-h-[16rem] overflow-hidden bg-raised">
        <Image src={image} alt="" fill sizes="(max-width:1024px) 100vw, 560px" className="object-cover opacity-65 transition-transform duration-[1200ms] group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-br from-canvas/30 via-transparent to-canvas/55" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-4">
          {topLeft && <span className="text-[12px] font-medium text-fg/85 first-letter:uppercase">{topLeft}</span>}
          {topRight && <span className="text-[12px] font-medium text-fg/85 first-letter:uppercase">{topRight}</span>}
        </div>
      </div>

      <div className="flex flex-col p-6 sm:p-8">
        <p className="cap text-accent">{eyebrow}</p>
        <h3 className="mt-2 text-[clamp(1.4rem,2.4vw,1.75rem)] font-medium leading-tight tracking-[-0.03em]">{title}</h3>
        <div className="mt-5 flex-1">{children}</div>
        {action && (
          <Link
            href={action.href}
            className="mt-7 flex items-center justify-between gap-4 rounded-xl bg-accent px-5 py-3.5 text-canvas transition-[filter] hover:brightness-110"
          >
            <span>
              <span className="block text-[14px] font-semibold">{action.label}</span>
              {action.note && <span className="block text-[11px] opacity-80">{action.note}</span>}
            </span>
            <span className="text-[18px] leading-none">+</span>
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Plan card: a header band, one oversized figure, a list of supporting
 * numbers, then a CTA. Used for the benchmark contenders.
 */
export function PlanCard({
  name,
  note,
  featured,
  figure,
  figureOf,
  figureLabel,
  rows,
  footer,
  className,
}: {
  name: string;
  note: string;
  featured?: boolean;
  figure: React.ReactNode;
  figureOf: string;
  figureLabel: string;
  rows: { label: string; value: React.ReactNode; tone?: "allow" | "block" }[];
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-3xl border bg-surface",
        featured ? "border-accent/45" : "border-line",
        className,
      )}
    >
      <div className={cn("flex items-center justify-between gap-3 border-b px-5 py-4", featured ? "border-accent/30 bg-accent/10" : "border-line bg-raised/50")}>
        <div>
          <p className={cn("text-[14px] font-semibold", featured && "text-accent")}>{name}</p>
          <p className="cap mt-1">{note}</p>
        </div>
        {featured && <span className="rounded-full bg-accent-dim px-2.5 py-1 text-[12px] font-medium text-accent">Dissent</span>}
      </div>

      <div className="px-5 py-5 text-center">
        <p className="cap first-letter:uppercase">{figureLabel}</p>
        <p className="mt-1 text-[2.25rem] font-medium leading-none tracking-[-0.04em] text-allow">
          {figure}
          <span className="text-[1rem] text-faint"> / {figureOf}</span>
        </p>
      </div>

      <dl className="flex-1 border-t border-line">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 last:border-0">
            <dt className="cap first-letter:uppercase">{r.label}</dt>
            <dd className={cn("tabular text-[14px]", r.tone === "allow" && "text-allow", r.tone === "block" && "text-block")}>{r.value}</dd>
          </div>
        ))}
      </dl>

      {footer && <div className="border-t border-line p-4">{footer}</div>}
    </div>
  );
}

/** Figure card: eyebrow, oversized number, supporting line. */
export function FigureCard({
  label,
  children,
  hint,
  tone,
  className,
}: {
  label: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "allow" | "block" | "accent";
  className?: string;
}) {
  const { ref, onPointerMove } = useSpot();
  return (
    <div
      ref={ref}
      onPointerMove={onPointerMove}
      className={cn(
        "flex h-full flex-col justify-between rounded-2xl border border-line bg-surface p-5",
        tone === "allow" && "tint-allow",
        tone === "block" && "tint-block",
        tone === "accent" && "tint-accent",
        className,
      )}
    >
      <p className="cap">{label}</p>
      <p className={cn("mt-5 text-[2rem] font-medium leading-none tracking-[-0.04em]", tone === "allow" && "text-allow", tone === "block" && "text-block", tone === "accent" && "text-accent")}>{children}</p>
      {hint && <p className="mt-2 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}
