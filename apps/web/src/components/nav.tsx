"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Mark } from "@/components/mark";
import { EASE } from "@/components/motion/primitives";
import { useTheme } from "@/components/theme-provider";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MOCK_MODE } from "@/lib/mock";

const links = [
  { href: "/vault/vault.dissent.eth", label: "Vault", match: "/vault" },
  { href: "/decision/d-91e0d5", label: "Decisions", match: "/decision" },
  { href: "/benchmark", label: "Benchmark", match: "/benchmark" },
  { href: "/feed", label: "Feed", match: "/feed" },
  { href: "/status", label: "Status", match: "/status" },
];

export function Nav() {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (v) => setStuck(v > 8));

  return (
    <div className={cn("sticky top-0 z-50 transition-colors duration-300", stuck && "border-b border-line bg-canvas/80 backdrop-blur-xl")}>
      <div className="mx-auto flex h-14 w-full max-w-[72rem] items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em]" onClick={() => setOpen(false)}>
            <Mark className="size-4" />
            Dissent
          </Link>
          {MOCK_MODE && (
            <span className="label hidden items-center gap-1.5 sm:inline-flex">
              <span className="size-1 rounded-full bg-warn blink" aria-hidden />
              sample data
            </span>
          )}
        </div>

        <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 md:flex">
          {links.map((l) => {
            const active = pathname.startsWith(l.match);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn("relative rounded px-3 py-1.5 text-[13px] transition-colors", active ? "text-fg" : "text-faint hover:text-muted")}
              >
                {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded bg-raised" transition={{ duration: 0.35, ease: EASE }} />}
                <span className="relative">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="grid size-8 place-items-center rounded text-faint transition hover:bg-raised hover:text-fg"
          >
            {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </button>
          <ButtonLink href="/vault/vault.dissent.eth" size="sm" className="hidden sm:inline-flex">
            Open vault
          </ButtonLink>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label="Menu"
            className="grid size-8 place-items-center rounded text-faint transition hover:bg-raised hover:text-fg md:hidden"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden border-t border-line bg-canvas md:hidden"
          >
            <ul className="px-5 py-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={cn("block border-b border-line py-3 text-[14px] last:border-0", pathname.startsWith(l.match) ? "text-fg" : "text-muted")}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  );
}
