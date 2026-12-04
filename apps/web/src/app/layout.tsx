import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Shell } from "@/components/shell";
import { ToastProvider } from "@/components/ui/toast";
import { getSite } from "@/lib/server/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Dissent: no AI moves your money alone", template: "%s · Dissent" },
  description:
    "A jury of three independent AI agents sits between a trading agent and the vault. Two of three signatures move money. Every vote is sealed on Hedera.",
  openGraph: { title: "Dissent", description: "No AI moves your money alone.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f5",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body>
        <div className="glow" aria-hidden />
        <div className="grid-bg" aria-hidden />
        <ToastProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded focus:bg-fg focus:px-3 focus:py-2 focus:text-canvas"
          >
            Skip to content
          </a>
          <Shell site={site}>{children}</Shell>
        </ToastProvider>
      </body>
    </html>
  );
}
