"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { DOCS, SECTIONS, searchIndex } from "@/lib/docs";

/** Left rail of the docs: search plus the section tree. */
export function DocNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const index = useMemo(searchIndex, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return index
      .map((d) => ({ d, score: (d.title.toLowerCase().includes(t) ? 3 : 0) + (d.text.toLowerCase().includes(t) ? 1 : 0) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [q, index]);

  return (
    <div>
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" aria-hidden />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search docs"
          aria-label="Search docs"
          className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-12 text-[13px] outline-none transition placeholder:text-faint focus:border-line-strong"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] text-faint">Ctrl K</kbd>
      </div>

      {q.trim() ? (
        <ul className="space-y-1">
          {results.length === 0 && <li className="px-2 py-2 text-[13px] text-faint">No matches for “{q}”.</li>}
          {results.map(({ d }) => (
            <li key={d.slug}>
              <Link href={`/docs/${d.slug}`} onClick={() => { setQ(""); onNavigate?.(); }} className="block rounded-lg px-2.5 py-2 hover:bg-raised">
                <span className="block text-[13px] font-medium text-fg">{d.title}</span>
                <span className="block text-[11px] text-faint">{d.section}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <nav aria-label="Documentation" className="space-y-6">
          {SECTIONS.map((s) => (
            <div key={s}>
              <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">{s}</p>
              <ul className="space-y-px border-l border-line">
                {DOCS.filter((d) => d.section === s).map((d) => {
                  const active = pathname === `/docs/${d.slug}` || (d.slug === "introduction" && pathname === "/docs");
                  return (
                    <li key={d.slug}>
                      <Link
                        href={`/docs/${d.slug}`}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "-ml-px block border-l py-1.5 pl-3.5 text-[13.5px] transition-colors",
                          active ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:border-line-strong hover:text-fg",
                        )}
                      >
                        {d.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      )}
    </div>
  );
}
