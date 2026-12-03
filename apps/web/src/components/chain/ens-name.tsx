import Link from "next/link";
import { cn } from "@/lib/cn";

export function EnsName({
  name,
  href,
  verified,
  size = 18,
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
      <span
        aria-hidden
        className={cn("inline-block shrink-0 rounded-full", verified === false ? "bg-warn/50" : "bg-accent")}
        style={{ width: size / 3, height: size / 3 }}
      />
      <span className="truncate font-mono text-[12px]">{name}</span>
      {verified === false && <span className="label shrink-0 text-warn">unverified</span>}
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

export function EnsAvatar({ name, size = 24 }: { name: string; size?: number }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: `conic-gradient(from ${h}deg, hsl(${h} 60% 55%), hsl(${(h + 120) % 360} 60% 50%), hsl(${h} 60% 55%))` }}
    />
  );
}
