import { BadgeCheck, Bot, Quote } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/chain/status-badge";
import { DecisionPanel } from "@/components/decision/decision-panel";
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
      <header>
        <Link href={`/vault/${decision.vaultName}`} className="font-mono text-xs uppercase tracking-[0.18em] text-accent hover:underline">
          ← {decision.vaultName}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{decision.title}</h1>
          <StatusBadge status={decision.status} />
        </div>
        <p className="mt-2 text-muted">
          {decision.action} {decision.amount} {decision.tokenIn}
          {decision.tokenOut !== decision.tokenIn && ` → ${decision.tokenOut}`} · proposed {timeAgo(decision.createdAt)} · {decision.id}
        </p>
      </header>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <Quote className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-muted">What triggered the agent</p>
            <blockquote className="mt-1.5 text-base leading-relaxed">{decision.trigger.text}</blockquote>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <span className="font-medium text-fg">{decision.trigger.author}</span>
              {decision.trigger.verified ? (
                <Badge tone="accent">
                  <BadgeCheck className="size-3.5" aria-hidden /> verified agent name
                </Badge>
              ) : (
                <Badge tone="warn">unverified</Badge>
              )}
            </p>
          </div>
        </div>
      </Card>

      <DecisionPanel decision={decision} autoplay={live === "1"} />

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Bot className="size-4.5 text-muted" aria-hidden /> Agent reasoning
            </span>
          }
          subtitle="For humans only. Never sent to jurors."
        />
        <ol className="list-decimal space-y-2 px-9 py-5 text-sm leading-relaxed text-muted">
          {decision.agentTrace.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </Card>

      {others.length > 0 && (
        <section aria-label="Other decisions">
          <h2 className="mb-3 font-serif text-xl">Other decisions</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((o) => (
              <Link key={o.id} href={`/decision/${o.id}`} className="rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted transition hover:border-accent/50 hover:text-fg">
                {o.title}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
