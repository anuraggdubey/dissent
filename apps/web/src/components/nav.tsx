"use client";

import { Menu, Moon, Scale, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DemoBanner } from "@/components/demo-banner";
import { useTheme } from "@/components/theme-provider";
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

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
      <DemoBanner />
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-serif text-xl tracking-tight" onClick={() => setOpen(false)}>
          <span className="grid size-8 place-items-center rounded-lg bg-accent text-canvas">
            <Scale className="size-4.5" aria-hidden />
          </span>
          Dissent
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname.startsWith(l.match) ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm text-muted transition hover:text-fg",
                pathname.startsWith(l.match) && "bg-raised text-fg",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="grid size-9 place-items-center rounded-md text-muted transition hover:bg-raised hover:text-fg"
          >
            {theme === "dark" ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label="Menu"
            className="grid size-9 place-items-center rounded-md text-muted transition hover:bg-raised hover:text-fg md:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line bg-canvas px-4 py-3 md:hidden">
          <ul className="grid gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={cn("block rounded-md px-3 py-3 text-base text-muted", pathname.startsWith(l.match) && "bg-raised text-fg")}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
