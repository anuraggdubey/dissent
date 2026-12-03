import { ArrowUpRight, Pause, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DriftBadge, checkDrift } from "@/components/chain/drift-badge";
import { EnsName } from "@/components/chain/ens-name";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { StatusBadge } from "@/components/chain/status-badge";
import { ProposeButton } from "@/components/propose-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Stat } from "@/components/ui/stat";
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
    <div className="space-y-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-accent">Vault</p>
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{vault.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <DriftBadge vault={vault} />
            {vault.rules.paused ? (
              <Badge tone="warn" dot>
                <Pause className="size-3.5" aria-hidden /> Paused in ENS
              </Badge>
            ) : (
              <Badge tone="neutral">
                <Play className="size-3.5" aria-hidden /> Accepting proposals
              </Badge>
            )}
          </div>
        </div>
        <ProposeButton paused={vault.rules.paused || !drift.ok} />
      </header>

      <section aria-label="Balances" className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total value" value={formatUsd(total)} hint="Held by the vault account" />
        {vault.balances.map((b) => (
          <Stat key={b.symbol} label={b.symbol} value={formatNumber(b.amount)} hint={formatUsd(b.usd)} />
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Latest decisions" subtitle="Every move above the petty cap goes to the jury." />
            {decisions.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No decisions yet" body="Propose a move and watch the jury work." />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {decisions.map((d) => (
                  <li key={d.id}>
                    <Link href={`/decision/${d.id}`} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-raised/60">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium group-hover:text-accent">{d.title}</p>
                        <p className="mt-0.5 text-sm text-muted">
                          {d.action} {d.amount} {d.tokenIn}
                          {d.tokenOut !== d.tokenIn && ` → ${d.tokenOut}`} · {timeAgo(d.createdAt)}
                        </p>
                      </div>
                      {d.votes.length > 0 && (
                        <span className="tabular hidden text-sm text-muted sm:block">{d.votes.filter((v) => v.vote === "yes").length} of 3 yes</span>
                      )}
                      <StatusBadge status={d.status} />
                      <ArrowUpRight className="size-4 text-muted transition group-hover:text-accent" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Rules" subtitle="Read live from ENS on every decision." action={<Badge tone="accent">ENS</Badge>} />
            <dl className="divide-y divide-line text-sm">
              {[
                ["dissent.limit", `${formatUsd(vault.rules.limit)} to need a jury`],
                ["dissent.pettyCap", `${formatUsd(vault.rules.pettyCap)} petty cash`],
                ["dissent.threshold", `${vault.rules.threshold} of ${vault.rules.jurors.length} signatures`],
                ["dissent.paused", vault.rules.paused ? "true" : "false"],
              ].map(([k, val]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-5 py-3">
                  <dt className="font-mono text-xs text-muted">{k}</dt>
                  <dd className="tabular text-right font-medium">{val}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card>
            <CardHeader title="The key" subtitle="What Hedera enforces, whatever the app says." />
            <div className="space-y-4 p-5 text-sm">
              <div className="rounded-xl border border-line bg-raised/60 p-4 font-mono text-xs leading-relaxed">
                <p className="text-fg">KeyList(1 of 2)</p>
                <p className="ml-3 text-muted">├ owner key</p>
                <p className="ml-3 text-muted">└ Threshold({vault.keyThreshold} of {vault.keyJurors.length})</p>
                <p className="ml-8 text-muted">chain · source · skeptic</p>
              </div>
              <p className="flex items-center justify-between gap-2">
                <span className="text-muted">Vault account</span>
                <HashScanLink kind="account" id={vault.hederaAccount} />
              </p>
              <p className="flex items-center justify-between gap-2">
                <span className="text-muted">Sealed record</span>
                <HashScanLink kind="topic" id={vault.topicId} />
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Jurors" subtitle="Resolved from the dissent.jurors record." />
            <ul className="space-y-3 p-5">
              {vault.rules.jurors.map((j) => (
                <li key={j}>
                  <EnsName name={j} href={`/juror/${j}`} verified={vault.keyJurors.includes(j)} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
