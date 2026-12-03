import { CountUp } from "@/components/motion/primitives";
import { cn } from "@/lib/cn";

/** A big figure in a plate. Label is mono, figure is display weight. */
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
  count?: number;
  hint?: React.ReactNode;
  tone?: "allow" | "block" | "accent";
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  return (
    <div className="panel rounded-2xl px-5 py-4">
      <p className="label">{label}</p>
      <p
        className={cn(
          "display mt-2.5 text-[2rem]",
          tone === "allow" && "text-allow",
          tone === "block" && "text-block",
          tone === "accent" && "text-accent",
        )}
      >
        {count !== undefined ? <CountUp value={count} prefix={prefix} suffix={suffix} decimals={decimals} /> : value}
      </p>
      {hint && <p className="mt-1.5 text-[12px] text-faint">{hint}</p>}
    </div>
  );
}
