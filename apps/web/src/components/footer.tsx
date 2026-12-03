import { HashScanLink } from "@/components/chain/hashscan-link";

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          <span className="font-serif text-fg">Dissent</span> · No AI moves your money alone.
        </p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Hedera testnet</span>
          <span>Sepolia ENS</span>
          <span className="inline-flex items-center gap-1.5">
            Sealed record: <HashScanLink kind="topic" id="0.0.11716767" />
          </span>
        </p>
      </div>
    </footer>
  );
}
