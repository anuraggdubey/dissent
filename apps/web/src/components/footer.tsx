import Link from "next/link";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { Mark } from "@/components/mark";

const cols = [
  { title: "Product", links: [["Vault", "/vault/vault.dissent.eth"], ["Decisions", "/decision/d-91e0d5"], ["Replay", "/replay/d-91e0d5"]] },
  { title: "Evidence", links: [["Benchmark", "/benchmark"], ["Feed", "/feed"], ["Status", "/status"]] },
  { title: "Jury", links: [["Chain", "/juror/chain.jury.dissent.eth"], ["Source", "/juror/source.jury.dissent.eth"], ["Skeptic", "/juror/skeptic.jury.dissent.eth"]] },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto w-full max-w-[72rem] px-5 py-14 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em]">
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
                    <Link href={href} className="text-muted transition hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-2 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="label">Hedera testnet · Sepolia ENS · ETHGlobal Agentic Markets</p>
          <p className="label flex items-center gap-2">
            Sealed record <HashScanLink kind="topic" id="0.0.11716767" />
          </p>
        </div>
      </div>
    </footer>
  );
}
