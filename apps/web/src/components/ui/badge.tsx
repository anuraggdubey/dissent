import { cn } from "@/lib/cn";

type Tone = "neutral" | "allow" | "block" | "warn" | "accent";
const tones: Record<Tone, string> = {
  neutral: "border-line bg-raised text-muted",
  allow: "border-allow/25 bg-allow-soft text-allow",
  block: "border-block/25 bg-block-soft text-block",
  warn: "border-warn/25 bg-warn-soft text-warn",
  accent: "border-accent/25 bg-accent-soft text-accent",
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
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-[-0.005em]", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
