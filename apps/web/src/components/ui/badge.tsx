import { cn } from "@/lib/cn";

type Tone = "neutral" | "allow" | "block" | "warn" | "accent";
const tones: Record<Tone, string> = {
  neutral: "bg-raised text-muted",
  allow: "bg-allow-dim text-allow",
  block: "bg-block-dim text-block",
  warn: "bg-warn-dim text-warn",
  accent: "bg-accent-dim text-accent",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium leading-none",
        tones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
