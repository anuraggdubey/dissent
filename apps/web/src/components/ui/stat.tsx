import { CountUp } from "@/components/motion/primitives";
import { FigureCard } from "@/components/ui/cards";

/** Thin wrapper so pages can pass a number and get the figure-card treatment. */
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
    <FigureCard label={label} hint={hint} tone={tone}>
      {count !== undefined ? <CountUp value={count} prefix={prefix} suffix={suffix} decimals={decimals} /> : value}
    </FigureCard>
  );
}
