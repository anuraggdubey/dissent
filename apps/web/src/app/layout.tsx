import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/footer";
import { ScrollProgress } from "@/components/motion/primitives";
import { Nav } from "@/components/nav";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/ui/toast";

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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#070709" },
  ],
};

// Dark is the default; only an explicit light preference flips it, before paint.
const themeScript = `try{if(localStorage.getItem('dissent-theme')==='light')document.documentElement.classList.add('light')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrains.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="glow" aria-hidden />
        <div className="grid-bg" aria-hidden />
        <ThemeProvider>
          <ToastProvider>
            <ScrollProgress />
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded focus:bg-fg focus:px-3 focus:py-2 focus:text-canvas"
            >
              Skip to content
            </a>
            <Nav />
            <main id="main" className="mx-auto w-full max-w-[72rem] px-5 pb-28 pt-12 sm:px-8">
              {children}
            </main>
            <Footer />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
