import { CountUp } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

export function Stat({
  label,
  value,
  count,
  hint,
  tone,
  prefix,
  suffix,
  decimals,
}: {
  label: string;
  value?: React.ReactNode;
  /** Pass a number instead of `value` to animate it counting up. */
  count?: number;
  hint?: React.ReactNode;
  tone?: "allow" | "block" | "accent";
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-5 shadow-soft transition-shadow hover:shadow-card">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-faint">{label}</p>
      <p className={cn("display mt-2 text-3xl", tone === "allow" && "text-allow", tone === "block" && "text-block", tone === "accent" && "text-accent")}>
        {count !== undefined ? <CountUp value={count} prefix={prefix} suffix={suffix} decimals={decimals} /> : value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
