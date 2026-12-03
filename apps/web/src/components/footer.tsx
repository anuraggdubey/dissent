import Link from "next/link";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { Mark } from "@/components/mark";

const cols = [
  {
    title: "Product",
    links: [
      ["Vault", "/vault/vault.dissent.eth"],
      ["Decisions", "/decision/d-91e0d5"],
      ["Replay", "/replay/d-91e0d5"],
    ],
  },
  {
    title: "Evidence",
    links: [
      ["Benchmark", "/benchmark"],
      ["Feed", "/feed"],
      ["Status", "/status"],
    ],
  },
  {
    title: "Jury",
    links: [
      ["Chain", "/juror/chain.jury.dissent.eth"],
      ["Source", "/juror/source.jury.dissent.eth"],
      ["Skeptic", "/juror/skeptic.jury.dissent.eth"],
    ],
  },
] as const;

/** Widths and offsets of the light streaks, in percent. */
const STREAKS = [
  { left: 16, w: 3.5, h: 70, o: 0.5 },
  { left: 24, w: 6, h: 100, o: 0.95 },
  { left: 34, w: 2.5, h: 52, o: 0.35 },
  { left: 42, w: 7, h: 88, o: 0.8 },
  { left: 54, w: 3, h: 64, o: 0.45 },
  { left: 61, w: 5.5, h: 100, o: 0.9 },
  { left: 71, w: 2.5, h: 46, o: 0.3 },
  { left: 78, w: 4.5, h: 76, o: 0.6 },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-line">
      {/* Band of raking light rising out of the fold, as the page closes. */}
      <div className="pointer-events-none absolute inset-x-0 -top-px h-40 overflow-hidden sm:h-56" aria-hidden>
        <div
          className="absolute inset-0"
          style={{ maskImage: "linear-gradient(to top, black, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, black, transparent 92%)" }}
        >
          {STREAKS.map((s, i) => (
            <span
              key={i}
              className="absolute bottom-0 origin-bottom -skew-x-[34deg] rounded-t-full"
              style={{
                left: `${s.left}%`,
                width: `${s.w}%`,
                height: `${s.h}%`,
                opacity: s.o,
                background: "linear-gradient(to top, var(--accent), color-mix(in oklab, var(--accent) 35%, transparent) 55%, transparent)",
              }}
            />
          ))}
        </div>
        <div
          className="absolute inset-x-0 bottom-0 h-px"
          style={{ background: "linear-gradient(to right, transparent, var(--accent), transparent)" }}
        />
      </div>

      <div className="relative mx-auto w-full max-w-[72rem] px-5 pb-12 pt-32 sm:px-8 sm:pt-44">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em]">
              <Mark className="size-4" />
              Dissent
            </Link>
            <p className="mt-4 max-w-[22rem] text-[13px] leading-relaxed text-muted">
              A jury of three independent AI agents between a trading agent and the vault. Two of three signatures move money.
            </p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="label mb-4">{c.title}</p>
              <ul className="space-y-2.5 text-[13px]">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-muted transition-colors hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Oversized wordmark, cropped by the page edge. */}
        <p
          aria-hidden
          className="display mt-16 select-none text-[clamp(4rem,17vw,11rem)] leading-[0.8] text-transparent sm:mt-20"
          style={{ WebkitTextStroke: "1px var(--line-strong)" }}
        >
          DISSENT
        </p>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="label">Hedera testnet · Sepolia ENS · ETHGlobal Agentic Markets</p>
          <p className="label flex items-center gap-2">
            Sealed record <HashScanLink kind="topic" id="0.0.11716767" />
          </p>
        </div>
      </div>
    </footer>
  );
}
