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
  useMotionValueEvent(scrollY, "change", (v) => setStuck(v > 12));

  return (
    <div className="sticky top-0 z-40">
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: EASE }}
        className={cn("mx-auto w-full max-w-6xl px-5 pt-4 transition-all duration-300 sm:px-8", stuck && "pt-2.5")}
      >
        <div
          className={cn(
            "flex h-14 items-center justify-between gap-4 rounded-full border px-3 transition-all duration-300",
            stuck ? "border-line bg-surface/80 shadow-card backdrop-blur-xl" : "border-transparent bg-transparent",
          )}
        >
          <Link href="/" className="flex items-center gap-2.5 pl-1.5 text-[15px] font-semibold tracking-[-0.02em]" onClick={() => setOpen(false)}>
            <Mark className="size-7" />
            Dissent
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-0.5 md:flex">
            {links.map((l) => {
              const active = pathname.startsWith(l.match);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("relative rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors", active ? "text-fg" : "text-muted hover:text-fg")}
                >
                  {active && (
                    <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-raised" transition={{ duration: 0.4, ease: EASE }} />
                  )}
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
              className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-fg"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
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
              className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-fg md:hidden"
            >
              {open ? <X className="size-4.5" /> : <Menu className="size-4.5" />}
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="mx-5 mt-2 rounded-3xl border border-line bg-surface p-2 shadow-float md:hidden"
          >
            <ul className="grid gap-0.5">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={cn("block rounded-2xl px-4 py-3 text-[15px] transition", pathname.startsWith(l.match) ? "bg-raised text-fg" : "text-muted")}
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
