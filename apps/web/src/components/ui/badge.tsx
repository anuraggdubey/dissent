import { cn } from "@/lib/cn";

type Tone = "neutral" | "allow" | "block" | "warn" | "accent";
const tones: Record<Tone, string> = {
  neutral: "border-line bg-raised text-muted",
  allow: "border-allow/25 bg-allow-dim text-allow",
  block: "border-block/25 bg-block-dim text-block",
  warn: "border-warn/25 bg-warn-dim text-warn",
  accent: "border-accent/25 bg-accent-dim text-accent",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em]",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
