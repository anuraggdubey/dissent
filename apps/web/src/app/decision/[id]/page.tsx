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
      <Reveal as="section" className="pb-2">
        <Link href={`/vault/${decision.vaultName}`} className="cap text-accent transition hover:text-fg">
          ← {decision.vaultName}
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="text-[clamp(1.5rem,4vw,2rem)] font-medium leading-tight tracking-[-0.035em]">{decision.title}</h1>
          <StatusBadge status={decision.status} />
        </div>
        <p className="mt-3 text-[15px] text-muted">
          {decision.action} {decision.amount} {decision.tokenIn}
          {decision.tokenOut !== decision.tokenIn && ` → ${decision.tokenOut}`} · {timeAgo(decision.createdAt)}
        </p>
        <p className="mt-1 break-all font-mono text-[11px] text-faint">{decision.id}</p>
      </Reveal>

      <Reveal delay={0.05}>
        <Panel>
          <PanelHead
            label="Trigger"
            action={decision.trigger.verified ? <Badge tone="accent">Verified name</Badge> : <Badge tone="warn">Unverified</Badge>}
          />
          <div className="px-5 pb-5 pt-2">
            <blockquote className="text-[15px] leading-relaxed">{decision.trigger.text}</blockquote>
            <p className="cap mt-4">{decision.trigger.author}</p>
          </div>
        </Panel>
      </Reveal>

      <DecisionPanel decision={decision} autoplay={live === "1"} />

      <Reveal>
        <Panel>
          <PanelHead label="Agent reasoning" action={<span className="cap">Never sent to jurors</span>} />
          <ol className="divide-y divide-line">
            {decision.agentTrace.map((t, i) => (
              <li key={t} className="flex gap-4 px-5 py-3">
                <span className="cap w-6 shrink-0 tabular-nums">{i + 1}</span>
                <p className="text-[13px] leading-relaxed text-muted">{t}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </Reveal>

      {others.length > 0 && (
        <Reveal as="section" aria-label="Other decisions" className="border-t border-line pt-7">
          <p className="cap mb-3">Other decisions</p>
          <ul className="divide-y divide-line">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/decision/${o.id}`} className="flex items-center justify-between gap-4 py-3.5 text-[14px] text-muted transition hover:text-fg">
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
