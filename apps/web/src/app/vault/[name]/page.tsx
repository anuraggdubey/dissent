import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DriftBadge, checkDrift } from "@/components/chain/drift-badge";
import { EnsName } from "@/components/chain/ens-name";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { StatusBadge } from "@/components/chain/status-badge";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { ProposeButton } from "@/components/propose-button";
import { Badge } from "@/components/ui/badge";
import { PageHead, Panel, PanelHead, SpecRow, SpecTable } from "@/components/ui/panel";
import { Stat } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/states";
import { formatNumber, formatUsd, timeAgo } from "@/lib/format";
import { getVault, listDecisions } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  return { title: decodeURIComponent(name) };
}

export default async function VaultPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const vaultName = decodeURIComponent(name);
  const vault = await getVault(vaultName);
  if (!vault) notFound();
  const decisions = await listDecisions(vault.name);
  const total = vault.balances.reduce((s, b) => s + b.usd, 0);
  const drift = checkDrift(vault);

  return (
    <div>
      <Reveal>
        <PageHead label="vault" title={vault.name} action={<ProposeButton paused={vault.rules.paused || !drift.ok} />}>
          <div className="flex flex-wrap items-center gap-2">
            <DriftBadge vault={vault} />
            <Badge tone={vault.rules.paused ? "warn" : "neutral"}>{vault.rules.paused ? "paused in ens" : "accepting proposals"}</Badge>
          </div>
        </PageHead>
      </Reveal>

      <RevealGroup aria-label="Balances" className="mb-4 grid items-stretch gap-4 sm:grid-cols-3" stagger={0.08}>
        <RevealItem className="h-full">
          <Stat label="total value" count={total} prefix="$" decimals={2} hint="Held by the vault account" />
        </RevealItem>
        {vault.balances.map((b) => (
          <RevealItem key={b.symbol} className="h-full">
            <Stat label={b.symbol} value={formatNumber(b.amount)} hint={formatUsd(b.usd)} />
          </RevealItem>
        ))}
      </RevealGroup>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1.45fr_1fr]">
        <Reveal className="flex min-w-0 flex-col" delay={0.05}>
          <Panel className="overflow-hidden">
            <PanelHead label="Latest decisions" action={<span className="cap">{decisions.length} total</span>} />
            {decisions.length === 0 ? (
              <EmptyState title="No decisions yet" body="Propose a move and watch the jury work." />
            ) : (
              <ul className="divide-y divide-line">
                {decisions.map((d) => (
                  <li key={d.id}>
                    <Link href={`/decision/${d.id}`} className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-raised sm:gap-4 sm:px-6">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium tracking-[-0.01em]">{d.title}</p>
                        <p className="mt-1 text-[13px] leading-snug text-muted">
                          {d.action.toLowerCase()} {d.amount} {d.tokenIn}
                          {d.tokenOut !== d.tokenIn && ` → ${d.tokenOut}`} · {timeAgo(d.createdAt)}
                        </p>
                      </div>
                      {d.votes.length > 0 && <span className="cap hidden shrink-0 sm:block">{d.votes.filter((v) => v.vote === "yes").length}/3 yes</span>}
                      <StatusBadge status={d.status} />
                      <ArrowUpRight className="hidden size-3.5 shrink-0 text-faint transition-all sm:block group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel className="mt-4">
            <PanelHead label="Jurors" />
            <ul className="divide-y divide-line">
              {vault.rules.jurors.map((j) => (
                <li key={j} className="px-5 py-3">
                  <EnsName name={j} href={`/juror/${j}`} verified={vault.keyJurors.includes(j)} size={18} />
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>

        <Reveal className="flex min-w-0 flex-col gap-4" delay={0.12}>
          <Panel spotlight>
            <PanelHead label="Rules" action={<Badge tone="accent">ens</Badge>} />
            <SpecTable>
              <SpecRow label="dissent.limit" value={`${formatUsd(vault.rules.limit)} to need a jury`} />
              <SpecRow label="dissent.pettyCap" value={`${formatUsd(vault.rules.pettyCap)} petty cash`} />
              <SpecRow label="dissent.threshold" value={`${vault.rules.threshold} of ${vault.rules.jurors.length}`} />
              <SpecRow label="dissent.paused" value={vault.rules.paused ? "true" : "false"} />
            </SpecTable>
          </Panel>

          <Panel spotlight className="flex flex-1 flex-col">
            <PanelHead label="The key" />
            <pre className="overflow-x-auto border-b border-line px-5 py-4 font-mono text-[11px] leading-relaxed text-muted">
              <code>
                <span className="text-fg">KeyList(1 of 2)</span>
                {"\n ├ owner key\n └ Threshold("}
                <span className="text-accent">
                  {vault.keyThreshold} of {vault.keyJurors.length}
                </span>
                {")\n    chain · source · skeptic"}
              </code>
            </pre>
            <SpecTable>
              <SpecRow label="vault account" value={<HashScanLink kind="account" id={vault.hederaAccount} />} />
              <SpecRow label="sealed record" value={<HashScanLink kind="topic" id={vault.topicId} />} />
              <SpecRow label="petty cash" value={<HashScanLink kind="account" id={vault.pettyAccount} />} />
            </SpecTable>
          </Panel>

        </Reveal>
      </div>
    </div>
  );
}
