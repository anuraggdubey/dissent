import { cn } from "@/lib/cn";

export function Card({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-3xl border border-line bg-surface shadow-soft", className)} {...rest} />;
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-line px-6 py-5", className)}>
      <div className="min-w-0">
        <h2 className="headline text-[17px]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-medium text-muted shadow-soft", className)}>
      {children}
    </span>
  );
}

export function SectionTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-10">
      {eyebrow && <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">{eyebrow}</p>}
      <h1 className="display text-4xl sm:text-5xl">{title}</h1>
      {children && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">{children}</p>}
    </div>
  );
}
