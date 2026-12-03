import Link from "next/link";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { Mark } from "@/components/mark";

const cols = [
  { title: "Product", links: [["Vault", "/vault/vault.dissent.eth"], ["Decisions", "/decision/d-91e0d5"], ["Replay", "/replay/d-91e0d5"]] },
  { title: "Evidence", links: [["Benchmark", "/benchmark"], ["Feed", "/feed"], ["Status", "/status"]] },
  { title: "Jury", links: [["Chain juror", "/juror/chain.jury.dissent.eth"], ["Source juror", "/juror/source.jury.dissent.eth"], ["Skeptic juror", "/juror/skeptic.jury.dissent.eth"]] },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em]">
              <Mark className="size-7" />
              Dissent
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
              A jury of three independent AI agents between a trading agent and the vault. Two of three signatures move money.
            </p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="mb-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">{c.title}</p>
              <ul className="space-y-2.5 text-sm">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-muted transition hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Hedera testnet · Sepolia ENS · built for ETHGlobal Agentic Markets</p>
          <p className="inline-flex items-center gap-1.5">
            Sealed record <HashScanLink kind="topic" id="0.0.11716767" />
          </p>
        </div>
      </div>
    </footer>
  );
}
