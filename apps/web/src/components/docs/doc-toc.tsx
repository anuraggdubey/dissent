"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** "On this page" with scroll-spy. */
export function DocToc({ items }: { items: { id: string; text: string }[] }) {
  const [active, setActive] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0) return;
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page">
      <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">On this page</p>
      <ul className="space-y-px border-l border-line">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={cn("-ml-px block border-l py-1.5 pl-3.5 text-[13px] leading-snug transition-colors", active === i.id ? "border-accent text-accent" : "border-transparent text-muted hover:text-fg")}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
