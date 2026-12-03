import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

function hue(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function EnsAvatar({ name, size = 24 }: { name: string; size?: number }) {
  const h = hue(name);
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full ring-1 ring-line"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(from ${h}deg, hsl(${h} 70% 62%), hsl(${(h + 70) % 360} 72% 56%), hsl(${(h + 150) % 360} 65% 66%), hsl(${h} 70% 62%))`,
      }}
    />
  );
}

export function EnsName({
  name,
  href,
  verified,
  size = 24,
  className,
}: {
  name: string;
  href?: string;
  verified?: boolean;
  size?: number;
  className?: string;
}) {
  const inner = (
    <>
      <EnsAvatar name={name} size={size} />
      <span className="truncate text-sm font-medium">{name}</span>
      {verified === true && <BadgeCheck className="size-4 shrink-0 text-accent" aria-label="Verified agent name" />}
      {verified === false && (
        <span className="shrink-0 rounded-full border border-warn/25 bg-warn-soft px-2 py-0.5 text-[10px] font-medium text-warn">unverified</span>
      )}
    </>
  );
  const cls = cn("inline-flex min-w-0 max-w-full items-center gap-2.5", className);
  return href ? (
    <Link href={href} className={cn(cls, "transition hover:text-accent")}>
      {inner}
    </Link>
  ) : (
    <span className={cls}>{inner}</span>
  );
}
