import { cn } from "@/lib/cn";

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "allow" | "block" | "accent" }) {
  return (
    <div className="rounded-xl border border-line bg-surface/80 p-4">
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("tabular mt-1.5 font-serif text-3xl tracking-tight", tone === "allow" && "text-allow", tone === "block" && "text-block", tone === "accent" && "text-accent")}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
