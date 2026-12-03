import { BadgeCheck, Bot, Quote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/chain/status-badge";
import { DecisionPanel } from "@/components/decision/decision-panel";
import { DemoBanner } from "@/components/demo-banner";
import { Reveal } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { getDecision, listDecisions } from "@/lib/data";
import { timeAgo } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const d = await getDecision(id);
  return { title: d ? d.title : "Decision" };
}

export default async function DecisionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ live?: string }> }) {
  const [{ id }, { live }] = await Promise.all([params, searchParams]);
  const decision = await getDecision(id);
  if (!decision) notFound();
  const others = (await listDecisions(decision.vaultName)).filter((d) => d.id !== decision.id);

  return (
    <div className="space-y-8">
      <DemoBanner />

      <Reveal as="section">
        <Link href={`/vault/${decision.vaultName}`} className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent transition hover:text-accent-2">
          ← {decision.vaultName}
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="display text-[clamp(2rem,6vw,3.25rem)]">{decision.title}</h1>
          <StatusBadge status={decision.status} />
        </div>
        <p className="mt-3 text-[15px] text-muted">
          {decision.action} {decision.amount} {decision.tokenIn}
          {decision.tokenOut !== decision.tokenIn && ` → ${decision.tokenOut}`} · proposed {timeAgo(decision.createdAt)} ·{" "}
          <span className="font-mono text-[13px] text-faint">{decision.id}</span>
        </p>
      </Reveal>

      <Reveal delay={0.06}>
        <Card className="p-6">
          <div className="flex items-start gap-3.5">
            <Quote className="mt-0.5 size-4.5 shrink-0 text-accent" aria-hidden />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.12em] text-faint">What triggered the agent</p>
              <blockquote className="mt-2 text-[15px] leading-relaxed">{decision.trigger.text}</blockquote>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-medium">{decision.trigger.author}</span>
                {decision.trigger.verified ? (
                  <Badge tone="accent">
                    <BadgeCheck className="size-3" aria-hidden /> verified agent name
                  </Badge>
                ) : (
                  <Badge tone="warn">unverified</Badge>
                )}
              </p>
            </div>
          </div>
        </Card>
      </Reveal>

      <DecisionPanel decision={decision} autoplay={live === "1"} />

      <Reveal>
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Bot className="size-4 text-muted" aria-hidden /> Agent reasoning
              </span>
            }
            subtitle="For humans only. Never sent to jurors."
          />
          <ol className="list-decimal space-y-2 px-11 py-6 text-[13px] leading-relaxed text-muted marker:text-faint">
            {decision.agentTrace.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        </Card>
      </Reveal>

      {others.length > 0 && (
        <Reveal as="section" aria-label="Other decisions">
          <h2 className="headline mb-4 text-lg">Other decisions</h2>
          <div className="flex flex-wrap gap-2.5">
            {others.map((o) => (
              <Link
                key={o.id}
                href={`/decision/${o.id}`}
                className="rounded-full border border-line bg-surface px-4 py-2 text-[13px] text-muted shadow-soft transition hover:border-accent/35 hover:text-fg"
              >
                {o.title}
              </Link>
            ))}
          </div>
        </Reveal>
      )}
    </div>
  );
}
