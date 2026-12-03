import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/chain/status-badge";
import { DecisionPanel } from "@/components/decision/decision-panel";
import { Reveal } from "@/components/motion/primitives";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHead } from "@/components/ui/panel";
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
    <div className="space-y-7">
      <Reveal as="section" className="border-b border-line pb-7">
        <Link href={`/vault/${decision.vaultName}`} className="label text-accent transition hover:text-fg">
          ← {decision.vaultName}
        </Link>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <h1 className="display text-[clamp(1.875rem,5.5vw,3rem)]">{decision.title}</h1>
          <StatusBadge status={decision.status} />
        </div>
        <p className="label mt-4">
          {decision.action.toLowerCase()} {decision.amount} {decision.tokenIn}
          {decision.tokenOut !== decision.tokenIn && ` → ${decision.tokenOut}`} · {timeAgo(decision.createdAt)} · {decision.id}
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <Panel spotlight>
          <PanelHead
            label="trigger"
            action={decision.trigger.verified ? <Badge tone="accent">verified name</Badge> : <Badge tone="warn">unverified</Badge>}
          />
          <div className="px-5 py-5">
            <blockquote className="border-l border-line-strong pl-4 text-[15px] leading-relaxed">{decision.trigger.text}</blockquote>
            <p className="label mt-4 pl-4">— {decision.trigger.author}</p>
          </div>
        </Panel>
      </Reveal>

      <DecisionPanel decision={decision} autoplay={live === "1"} />

      <Reveal>
        <Panel>
          <PanelHead label="agent reasoning" action={<span className="label">never sent to jurors</span>} />
          <ol className="divide-y divide-line">
            {decision.agentTrace.map((t, i) => (
              <li key={t} className="flex gap-4 px-5 py-3">
                <span className="label shrink-0 pt-0.5">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[13px] leading-relaxed text-muted">{t}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </Reveal>

      {others.length > 0 && (
        <Reveal as="section" aria-label="Other decisions" className="border-t border-line pt-7">
          <p className="label mb-4">other decisions</p>
          <ul className="divide-y divide-line">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/decision/${o.id}`} className="flex items-center justify-between gap-4 py-3 text-[13px] text-muted transition hover:text-fg">
                  {o.title}
                  <StatusBadge status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      )}
    </div>
  );
}
