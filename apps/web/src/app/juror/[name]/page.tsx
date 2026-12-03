import { Cpu, Fingerprint, Radio } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnsAvatar } from "@/components/chain/ens-name";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { VoteChip } from "@/components/chain/vote-chip";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Hash } from "@/components/ui/hash";
import { Stat } from "@/components/ui/stat";
import { getJuror } from "@/lib/data";
import { pct, timeAgo } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  return { title: decodeURIComponent(name).split(".")[0] + " juror" };
}

export default async function JurorPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const data = await getJuror(decodeURIComponent(name));
  if (!data) notFound();
  const { juror, votes } = data;
  const bench = juror.stats.find((s) => s.source === "benchmark")!;
  const live = juror.stats.find((s) => s.source === "live")!;

  const records: [string, React.ReactNode][] = [
    ["dissent.model", juror.model],
    ["dissent.pubkey", <Hash key="pk" value={juror.pubkey} label="public key" />],
    ["dissent.hedera-account", <HashScanLink key="acc" kind="account" id={juror.accountId} />],
    ["agent-endpoint[mcp]", <span key="ep" className="break-all font-mono text-xs">{juror.endpoint}</span>],
    ["HCS-14 UAID", <span key="uaid" className="break-all font-mono text-xs">{juror.uaid}</span>],
  ];

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-5">
        <EnsAvatar name={juror.name} size={64} />
        <div className="min-w-0">
          <p className="mb-1 font-mono text-xs uppercase tracking-[0.18em] text-accent">{juror.role} juror</p>
          <h1 className="truncate font-serif text-3xl tracking-tight sm:text-4xl">{juror.name}</h1>
          <p className="mt-1 text-muted">{juror.tagline}</p>
        </div>
      </header>

      <section aria-label="Track record" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Benchmark votes" value={bench.votes} hint="24 synthetic scenarios" />
        <Stat label="Benchmark dissents" value={bench.dissents} hint={`${bench.dissentsRight} turned out right`} tone="accent" />
        <Stat label="Live votes" value={live.votes} hint="Counted separately" />
        <Stat label="Dissent accuracy" value={bench.dissents ? pct(bench.dissentsRight / bench.dissents) : "–"} hint="When it disagreed, was it right?" tone="allow" />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="min-w-0">
          <CardHeader title="Past votes" subtitle="Each one is sealed on Hedera before it is revealed." />
          {votes.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No votes yet" body="This juror hasn't voted on a live decision." />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {votes.map(({ decision, vote }) => (
                <li key={decision.id}>
                  <Link href={`/decision/${decision.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-raised/60">
                    <VoteChip vote={vote.vote} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{decision.title}</p>
                      <p className="mt-0.5 line-clamp-1 text-sm text-muted">{vote.reasons[0]}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(decision.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="ENS records" subtitle="Static ones set by the owner, track record served live." action={<Badge tone="accent">ENS</Badge>} />
            <dl className="divide-y divide-line">
              {records.map(([k, val]) => (
                <div key={k} className="flex flex-col gap-1.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <dt className="shrink-0 font-mono text-xs text-muted">{k}</dt>
                  <dd className="min-w-0 text-sm sm:text-right">{val}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card className="p-5">
            <p className="mb-3 text-sm font-medium">What it sees</p>
            <ul className="space-y-2 text-sm text-muted">
              {juror.sees.map((s) => (
                <li key={s} className="flex gap-2">
                  <Radio className="mt-0.5 size-4 shrink-0 text-accent/70" aria-hidden /> {s}
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-4 border-t border-line pt-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Cpu className="size-3.5" aria-hidden /> {juror.company}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Fingerprint className="size-3.5" aria-hidden /> own ECDSA key
              </span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
