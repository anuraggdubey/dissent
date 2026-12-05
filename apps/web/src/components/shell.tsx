"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/footer";
import { ScrollProgress } from "@/components/motion/primitives";
import { Nav } from "@/components/nav";
import { Sidebar } from "@/components/sidebar";
import type { Site } from "@/lib/server/site";

/**
 * The landing page is a pitch, so it keeps the top nav and the full footer.
 * Everything else is the console, so it gets the fixed left rail instead.
 * Below lg the rail is hidden and the top nav returns, which is the right
 * shape on a phone anyway.
 */
export function Shell({ children, site }: { children: React.ReactNode; site: Site }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const isDocs = pathname.startsWith("/docs");

  if (isLanding) {
    return (
      <>
        <ScrollProgress />
        <Nav site={site} />
        <main id="main" className="mx-auto w-full max-w-[72rem] px-5 pb-28 pt-6 sm:px-8">
          {children}
        </main>
        <Footer site={site} />
      </>
    );
  }

  // Docs read like documentation, so they keep the top nav and bring their own left tree and right rail.
  if (isDocs) {
    return (
      <>
        <Nav site={site} />
        <main id="main" className="w-full px-5 pb-16 pt-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </>
    );
  }

  return (
    <>
      <Sidebar site={site} />
      <div className="lg:pl-[248px]">
        <div className="lg:hidden">
          <Nav site={site} />
        </div>
        <main id="main" className="mx-auto w-full max-w-[80rem] px-5 pb-24 pt-8 sm:px-8 lg:px-10 lg:pt-10">
          {children}
        </main>
      </div>
    </>
  );
}
