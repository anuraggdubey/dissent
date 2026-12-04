"use client";

import { Moon, Sun } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EASE } from "@/components/motion/primitives";
import { Mark } from "@/components/mark";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/cn";
import type { Site } from "@/lib/server/site";

const groups = (site: Site) => [
  {
    label: "vault",
    items: [
      { href: `/vault/${site.vaultName}`, label: "Overview", match: "/vault" },
      { href: site.latestDecisionId ? `/decision/${site.latestDecisionId}` : `/vault/${site.vaultName}`, label: "Decisions", match: "/decision" },
      { href: site.latestDecisionId ? `/replay/${site.latestDecisionId}` : `/vault/${site.vaultName}`, label: "Replay", match: "/replay" },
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
      { href: `/juror/chain.jury.${site.vaultName.replace(/^vault\./, "")}`, label: "Chain", match: "/juror/chain" },
      { href: `/juror/source.jury.${site.vaultName.replace(/^vault\./, "")}`, label: "Source", match: "/juror/source" },
      { href: `/juror/skeptic.jury.${site.vaultName.replace(/^vault\./, "")}`, label: "Skeptic", match: "/juror/skeptic" },
    ],
  },
];

/** The readout a console would carry: what is live, right now. */
const readout = (site: Site): [string, string, "allow" | "block" | "muted"][] => [
  ["vault", site.vaultAccount || "n/a", "muted"],
  ["topic", site.latestSeq ? `#${site.latestSeq}` : "n/a", "muted"],
  ["drift", site.driftOk === null ? "unknown" : site.driftOk ? "ok" : "drift", site.driftOk ? "allow" : site.driftOk === false ? "block" : "muted"],
];

export function Sidebar({ site }: { site: Site }) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col border-r border-line bg-canvas lg:flex">
      <div className="flex items-center gap-2 border-b border-line py-4 pl-8 pr-5">
        <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em]">
          <Mark className="size-4" />
          Dissent
        </Link>
      </div>

      <nav aria-label="Console" className="flex-1 overflow-y-auto py-5">
        {groups(site).map((g) => (
          <div key={g.label} className="mb-6 last:mb-0">
            <p className="label pb-2.5 pl-8 pr-5">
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
                        "relative block py-2 pl-8 pr-5 text-[13px] transition-colors",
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

      <div className="border-t border-line py-4 pl-8 pr-5">
        <p className="label mb-3 flex items-center gap-1.5">
          <span className="size-1 rounded-full bg-allow blink" aria-hidden />
          live
        </p>
        <dl className="space-y-1.5">
          {readout(site).map(([k, v, tone]) => (
            <div key={k} className="flex items-baseline justify-between gap-3">
              <dt className="label">{k}</dt>
              <dd className={cn("font-mono text-[11px]", tone === "allow" ? "text-allow" : tone === "block" ? "text-block" : "text-muted")}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex items-center justify-between border-t border-line py-3 pl-8 pr-5">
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
