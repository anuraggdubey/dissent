import { cn } from "@/lib/cn";

type Tone = "neutral" | "allow" | "block" | "warn" | "accent";
const tones: Record<Tone, string> = {
  neutral: "border-line bg-raised text-muted",
  allow: "border-allow/30 bg-allow-soft text-allow",
  block: "border-block/30 bg-block-soft text-block",
  warn: "border-warn/30 bg-warn-soft text-warn",
  accent: "border-accent/30 bg-accent-soft text-accent",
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
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
