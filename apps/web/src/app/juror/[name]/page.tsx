import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HashScanLink } from "@/components/chain/hashscan-link";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Hash } from "@/components/ui/hash";
import { PageHead, Panel, PanelHead, SpecRow, SpecTable } from "@/components/ui/panel";
import { Stat } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/states";
import { getJuror } from "@/lib/data";
import { pct, timeAgo } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  return { title: `${decodeURIComponent(name).split(".")[0]} juror` };
}

export default async function JurorPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const data = await getJuror(decodeURIComponent(name));
  if (!data) notFound();
  const { juror, votes } = data;
  const bench = juror.stats.find((s) => s.source === "benchmark")!;
  const live = juror.stats.find((s) => s.source === "live")!;

  return (
    <div>
      <Reveal>
        <PageHead label={`${juror.role} juror`} title={juror.name}>
          {juror.tagline}
        </PageHead>
      </Reveal>

      <RevealGroup aria-label="Track record" className="mb-4 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.07}>
        <RevealItem className="h-full">
          <Stat label="benchmark votes" count={bench.votes} hint="24 synthetic scenarios" />
        </RevealItem>
        <RevealItem className="h-full">
          <Stat label="benchmark dissents" count={bench.dissents} hint={`${bench.dissentsRight} turned out right`} tone="accent" />
        </RevealItem>
        <RevealItem className="h-full">
          <Stat label="live votes" count={live.votes} hint="Counted separately" />
        </RevealItem>
        <RevealItem className="h-full">
          <Stat label="dissent accuracy" value={bench.dissents ? pct(bench.dissentsRight / bench.dissents) : "–"} hint="When it disagreed, was it right?" tone="allow" />
        </RevealItem>
      </RevealGroup>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Reveal className="flex min-w-0 flex-col" delay={0.05}>
          <Panel className="flex h-full flex-col overflow-hidden">
            <PanelHead label="past votes" action={<span className="cap">{votes.length} on record</span>} />
            {votes.length === 0 ? (
              <EmptyState title="No votes yet" body="This juror hasn't voted on a live decision." />
            ) : (
              <ul className="flex-1 divide-y divide-line">
                {votes.map(({ decision, vote }) => (
                  <li key={decision.id}>
                    <Link href={`/decision/${decision.id}`} className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-raised">
                      <span
                        className={
                          vote.vote === "yes"
                            ? "label shrink-0 pt-0.5 text-allow"
                            : "label shrink-0 pt-0.5 text-block"
                        }
                      >
                        {vote.vote}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{decision.title}</p>
                        <p className="mt-1 line-clamp-1 font-mono text-[11px] text-faint">{vote.reasons[0]}</p>
                      </div>
                      <span className="label shrink-0">{timeAgo(decision.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </Reveal>

        <Reveal className="flex min-w-0 flex-col gap-4" delay={0.12}>
          <Panel spotlight>
            <PanelHead label="ENS records" action={<Badge tone="accent">ENS</Badge>} />
            <SpecTable>
              <SpecRow label="dissent.model" value={juror.model} />
              <SpecRow label="dissent.pubkey" value={<Hash value={juror.pubkey} label="public key" />} />
              <SpecRow label="hedera account" value={<HashScanLink kind="account" id={juror.accountId} />} />
              <SpecRow label="agent-endpoint" value={<span className="break-all text-[11px]">{juror.endpoint || "not published yet"}</span>} />
              <SpecRow label="hcs-14 uaid" value={<span className="break-all text-[11px]">{juror.uaid || "none"}</span>} />
            </SpecTable>
          </Panel>

          <Panel className="flex flex-1 flex-col">
            <PanelHead label="what it sees" />
            <ul className="divide-y divide-line">
              {juror.sees.map((s) => (
                <li key={s} className="flex gap-2.5 px-5 py-2.5 font-mono text-[11px] text-muted">
                  <span className="text-line-strong">·</span>
                  {s}
                </li>
              ))}
            </ul>
            <p className="label mt-auto border-t border-line px-5 py-3">{juror.company} model · own ecdsa key</p>
          </Panel>
        </Reveal>
      </div>
    </div>
  );
}
