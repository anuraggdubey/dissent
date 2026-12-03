import { ArrowRight, Eye, FileLock2, Gavel, KeyRound, ScanSearch, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { HeroJury } from "@/components/hero-jury";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getDefaultVaultName, listJurors } from "@/lib/data";

const steps = [
  { icon: Sparkles, title: "The agent proposes", body: "A trading agent reads prices and news, then proposes one move. It holds no key to the vault." },
  { icon: Eye, title: "Three jurors investigate", body: "Each juror fetches its own evidence, uses a different model, and votes in a sealed commit on Hedera." },
  { icon: KeyRound, title: "Two signatures move money", body: "The vault's key needs two of three juror signatures. One yes is never enough, and Hedera enforces it." },
  { icon: ShieldCheck, title: "Anyone can re-verify", body: "Replay the whole decision in your browser. Edit a database row and the line turns red." },
];

export default async function Home() {
  const [vaultName, jurors] = await Promise.all([getDefaultVaultName(), listJurors()]);

  return (
    <div className="space-y-28">
      <section className="grid items-center gap-14 pt-6 lg:grid-cols-[1.15fr_1fr] lg:pt-14">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 font-mono text-xs uppercase tracking-[0.16em] text-accent">
            <Gavel className="size-3.5" aria-hidden /> Agentic Markets · Hedera + ENS
          </p>
          <h1 className="font-serif text-5xl leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">
            No AI moves your money <em className="text-accent not-italic">alone.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Dissent puts a jury of three independent AI agents between a trading agent and the vault. The vault is a Hedera account whose key
            needs two of three juror signatures. Every vote is sealed on-chain, the rules live in ENS, and anyone can check the record.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href={`/vault/${vaultName}`} size="lg">
              Enter the live vault <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
            <ButtonLink href="/decision/d-91e0d5" size="lg" variant="secondary">
              Watch a decision
            </ButtonLink>
          </div>
        </div>
        <HeroJury />
      </section>

      <section aria-labelledby="how">
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-accent">How it works</p>
        <h2 id="how" className="mb-10 max-w-2xl font-serif text-3xl tracking-tight sm:text-4xl">
          A decision takes about a minute and leaves a proof behind.
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title}>
              <Card className="h-full p-5">
                <div className="mb-5 flex items-center justify-between">
                  <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
                    <s.icon className="size-5" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                </div>
                <h3 className="font-serif text-lg">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="jurors">
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.18em] text-accent">The jury</p>
        <h2 id="jurors" className="mb-3 max-w-2xl font-serif text-3xl tracking-tight sm:text-4xl">
          Three jurors that cannot be fooled by the same trick.
        </h2>
        <p className="mb-10 max-w-2xl text-muted">
          Each has its own key, its own model from a different company, and sees different evidence. A poisoned headline reaches only one of them.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {jurors.map((j) => (
            <Link key={j.name} href={`/juror/${j.name}`} className="group">
              <Card className="h-full p-6 transition group-hover:border-accent/50 group-hover:bg-surface">
                <p className="font-mono text-xs uppercase tracking-widest text-accent">{j.role} juror</p>
                <p className="mt-3 font-serif text-2xl leading-snug">{j.tagline}</p>
                <ul className="mt-5 space-y-1.5 text-sm text-muted">
                  {j.sees.map((s) => (
                    <li key={s} className="flex gap-2">
                      <ScanSearch className="mt-0.5 size-4 shrink-0 text-accent/70" aria-hidden />
                      {s}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
                  Model from {j.company} · own Hedera key
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <Card className="grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <FileLock2 className="mb-5 size-8 text-accent" aria-hidden />
            <h2 className="font-serif text-3xl tracking-tight">Don't trust us. Replay it.</h2>
            <p className="mt-3 max-w-xl text-muted">
              The replay page recomputes every hash straight from the Hedera mirror node, in your browser, and compares each line with our database.
              Tamper with a vote and the line turns red.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <ButtonLink href="/replay/d-91e0d5">Open a replay</ButtonLink>
            <ButtonLink href="/benchmark" variant="secondary">
              See the benchmark
            </ButtonLink>
          </div>
        </Card>
      </section>
    </div>
  );
}
