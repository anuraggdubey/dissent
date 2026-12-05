import Link from "next/link";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { Mark } from "@/components/mark";
import type { Site } from "@/lib/server/site";

const colsFor = (site: Site) => {
  const parent = site.vaultName.replace(/^vault\./, "");
  const latest = site.latestDecisionId;
  return [
  {
    title: "Product",
    links: [
      ["Pay", "/pay"],
      ["Vault", `/vault/${site.vaultName}`],
      ["Decisions", latest ? `/decision/${latest}` : `/vault/${site.vaultName}`],
      ["Replay", latest ? `/replay/${latest}` : `/vault/${site.vaultName}`],
    ],
  },
  {
    title: "Evidence",
    links: [
      ["Benchmark", "/benchmark"],
      ["Feed", "/feed"],
      ["Status", "/status"],
      ["Docs", "/docs"],
    ],
  },
  {
    title: "Jury",
    links: [
      ["Chain juror", `/juror/chain.jury.${parent}`],
      ["Source juror", `/juror/source.jury.${parent}`],
      ["Skeptic juror", `/juror/skeptic.jury.${parent}`],
    ],
  },
  {
    title: "Chain",
    links: [
      ["Vault account", `https://hashscan.io/testnet/account/${site.vaultAccount}`],
      ["HCS topic", `https://hashscan.io/testnet/topic/${site.topicId}`],
      [parent, `https://sepolia.app.ens.domains/${parent}`],
    ],
  },
  ] as const;
};

export function Footer({ site }: { site: Site }) {
  const cols = colsFor(site);
  return (
    <footer className="relative mt-28 overflow-hidden border-t border-line">
      {/* A single soft pool of light at the seam, rather than a busy graphic. */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[58rem] -translate-x-1/2 rounded-[50%] blur-[90px]"
        style={{ background: "color-mix(in oklab, var(--accent) 22%, transparent)" }}
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px" style={{ background: "linear-gradient(to right, transparent, var(--accent), transparent)" }} aria-hidden />

      <div className="relative mx-auto w-full max-w-[72rem] px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_auto]">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.02em]">
              <Mark className="size-4" />
              Dissent
            </Link>
            <p className="display mt-6 text-[clamp(1.5rem,3.2vw,2rem)]">
              No AI moves
              <br />
              your money <span className="text-accent">alone.</span>
            </p>
            <p className="mt-5 text-[13px] leading-relaxed text-muted">
              A jury of three independent AI agents between a trading agent and the vault. Two of three signatures move money, and Hedera enforces it.
            </p>
            <p className="label mt-7 flex flex-wrap items-center gap-2">
              Sealed record <HashScanLink kind="topic" id={site.topicId} />
            </p>
          </div>

          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-14">
            {cols.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <p className="label mb-5 border-b border-line pb-3">{c.title}</p>
                <ul className="space-y-3 text-[13px]">
                  {c.links.map(([label, href]) => (
                    <li key={href}>
                      {href.startsWith("http") ? (
                        <a href={href} target="_blank" rel="noreferrer noopener" className="text-muted transition-colors hover:text-fg">
                          {label}
                        </a>
                      ) : (
                        <Link href={href} className="text-muted transition-colors hover:text-fg">
                          {label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-line py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="label">Hedera testnet · Sepolia ENS</p>
          <p className="label">Built for ETHGlobal Agentic Markets</p>
          <p className="label">© 2026 Dissent</p>
        </div>
      </div>

      {/* Oversized wordmark, cropped so roughly a quarter sits below the page edge. */}
      <div className="relative h-[clamp(4.5rem,11vw,9rem)] overflow-hidden" aria-hidden>
        <p
          className="display absolute inset-x-0 -bottom-[44%] select-none text-center text-[clamp(6rem,21vw,17rem)] leading-[0.74] text-transparent"
          style={{ WebkitTextStroke: "1px var(--line-strong)" }}
        >
          DISSENT
        </p>
      </div>
    </footer>
  );
}
