"use client";

import { Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EASE } from "@/components/motion/primitives";
import { Mark } from "@/components/mark";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/cn";
import { MOCK_MODE } from "@/lib/mock";

const GROUPS = [
  {
    label: "vault",
    items: [
      { href: "/vault/vault.dissent.eth", label: "Overview", match: "/vault" },
      { href: "/decision/d-91e0d5", label: "Decisions", match: "/decision" },
      { href: "/replay/d-91e0d5", label: "Replay", match: "/replay" },
    ],
  },
  {
    label: "evidence",
    items: [
      { href: "/benchmark", label: "Benchmark", match: "/benchmark" },
      { href: "/feed", label: "Feed", match: "/feed" },
      { href: "/status", label: "Status", match: "/status" },
    ],
  },
  {
    label: "jury",
    items: [
      { href: "/juror/chain.jury.dissent.eth", label: "Chain", match: "/juror/chain" },
      { href: "/juror/source.jury.dissent.eth", label: "Source", match: "/juror/source" },
      { href: "/juror/skeptic.jury.dissent.eth", label: "Skeptic", match: "/juror/skeptic" },
    ],
  },
];

/** The readout a console would carry: what is live, right now. */
const READOUT: [string, string, "allow" | "muted"][] = [
  ["vault", "0.0.11716765", "muted"],
  ["topic", "#133", "muted"],
  ["drift", "ok", "allow"],
];

export function Sidebar() {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <aside className="fixed bottom-4 left-4 top-4 z-40 hidden w-[220px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[inset_0_1px_0_color-mix(in_oklab,var(--fg)_8%,transparent),0_18px_48px_-20px_rgb(0_0_0/0.8)] lg:flex">
      <div className="flex items-center gap-2 border-b border-line px-5 py-4">
        <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em]">
          <Mark className="size-4" />
          Dissent
        </Link>
        {MOCK_MODE && <span className="ml-auto size-1 rounded-full bg-warn blink" aria-label="Sample data" />}
      </div>

      <nav aria-label="Console" className="flex-1 overflow-y-auto py-5">
        {GROUPS.map((g) => (
          <div key={g.label} className="mb-6 last:mb-0">
            <p className="label px-5 pb-2.5">
              <span className="text-line-strong">// </span>
              {g.label}
            </p>
            <ul>
              {g.items.map((it) => {
                const active = pathname.startsWith(it.match);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative block py-2 pl-5 pr-4 text-[13px] transition-colors",
                        active ? "text-fg" : "text-faint hover:text-muted",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="rail-active"
                          className="absolute inset-y-1 left-0 w-px bg-accent"
                          transition={{ duration: 0.35, ease: EASE }}
                        />
                      )}
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line px-5 py-4">
        <p className="label mb-3 flex items-center gap-1.5">
          <span className="size-1 rounded-full bg-allow blink" aria-hidden />
          live
        </p>
        <dl className="space-y-1.5">
          {READOUT.map(([k, v, tone]) => (
            <div key={k} className="flex items-baseline justify-between gap-3">
              <dt className="label">{k}</dt>
              <dd className={cn("font-mono text-[11px]", tone === "allow" ? "text-allow" : "text-muted")}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex items-center justify-between border-t border-line px-5 py-3">
        <Link href="/" className="label transition-colors hover:text-fg">
          ← back to site
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="grid size-7 place-items-center rounded text-faint transition hover:bg-raised hover:text-fg"
        >
          {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
        </button>
      </div>
    </aside>
  );
}
