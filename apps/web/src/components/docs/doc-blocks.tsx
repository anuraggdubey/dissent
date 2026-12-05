import { AlertTriangle, ArrowUpRight, CheckCircle2, Info } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Block } from "@/lib/docs";

/** `code`, **bold** and [label](href), nothing else. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("`")) return <code key={i} className="rounded-md border border-line bg-raised px-1.5 py-0.5 font-mono text-[0.84em] text-fg">{p.slice(1, -1)}</code>;
        if (p.startsWith("**")) return <strong key={i} className="font-semibold text-fg">{p.slice(2, -2)}</strong>;
        const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (m) {
          const external = m[2]!.startsWith("http");
          return external ? (
            <a key={i} href={m[2]} target="_blank" rel="noreferrer noopener" className="text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">{m[1]}</a>
          ) : (
            <Link key={i} href={m[2]!} className="text-accent underline decoration-accent/30 underline-offset-4 hover:decoration-accent">{m[1]}</Link>
          );
        }
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}

const TONES = {
  note: { icon: Info, cls: "tint-accent", label: "text-accent" },
  warn: { icon: AlertTriangle, cls: "tint-warn", label: "text-warn" },
  ok: { icon: CheckCircle2, cls: "tint-allow", label: "text-allow" },
} as const;

export function DocBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-5 text-[15px] leading-[1.75] text-muted">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h2":
            return (
              <h2 key={i} id={b.id} className="group scroll-mt-24 pt-6 text-[1.35rem] font-medium tracking-[-0.03em] text-fg">
                <a href={`#${b.id}`} className="no-underline">
                  {b.text}
                  <span className="ml-2 text-faint opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>#</span>
                </a>
              </h2>
            );
          case "h3":
            return <h3 key={i} id={b.id} className="scroll-mt-24 pt-3 text-[1.05rem] font-medium tracking-[-0.02em] text-fg">{b.text}</h3>;
          case "p":
            return <p key={i}><Inline text={b.text} /></p>;
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-2 pl-5 marker:text-line-strong">
                {b.items.map((it) => <li key={it}><Inline text={it} /></li>)}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="space-y-3">
                {b.items.map((it, n) => (
                  <li key={it} className="flex gap-3.5">
                    <span className="mt-[3px] grid size-[22px] shrink-0 place-items-center rounded-full border border-line bg-white font-mono text-[11px] text-faint">{n + 1}</span>
                    <span><Inline text={it} /></span>
                  </li>
                ))}
              </ol>
            );
          case "code":
            return (
              <figure key={i} className="overflow-hidden rounded-xl border border-line bg-white">
                {b.title && <figcaption className="border-b border-line bg-raised px-4 py-2 font-mono text-[11px] text-faint">{b.title}</figcaption>}
                <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[12.5px] leading-relaxed text-fg">{b.text}</pre>
              </figure>
            );
          case "callout": {
            const t = TONES[b.tone];
            const Icon = t.icon;
            return (
              <aside key={i} className={cn("flex gap-3 rounded-xl border p-4", t.cls)}>
                <Icon className={cn("mt-0.5 size-4 shrink-0", t.label)} aria-hidden />
                <div>
                  <p className="text-[14px] font-medium text-fg">{b.title}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-muted"><Inline text={b.text} /></p>
                </div>
              </aside>
            );
          }
          case "table":
            return (
              <div key={i} className="overflow-x-auto rounded-xl border border-line bg-white">
                <table className="w-full min-w-[32rem] border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-line bg-raised">
                      {b.head.map((h) => <th key={h} className="px-4 py-2.5 text-[12px] font-medium text-faint">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r) => (
                      <tr key={r.join("|")} className="border-b border-line align-top last:border-0">
                        {r.map((c, n) => <td key={n} className={cn("px-4 py-3 leading-snug", n === 0 ? "text-fg" : "text-muted")}><Inline text={c} /></td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "cards":
            return (
              <div key={i} className="grid gap-3 sm:grid-cols-2">
                {b.items.map((c) => (
                  <Link key={c.href} href={c.href} className="group rounded-xl border border-line bg-white p-4 transition hover:border-line-strong">
                    <p className="flex items-center justify-between text-[14px] font-medium text-fg">
                      {c.title}
                      <ArrowUpRight className="size-3.5 text-faint transition group-hover:text-accent" aria-hidden />
                    </p>
                    <p className="mt-1 text-[13px] leading-snug text-muted">{c.text}</p>
                  </Link>
                ))}
              </div>
            );
        }
      })}
    </div>
  );
}
