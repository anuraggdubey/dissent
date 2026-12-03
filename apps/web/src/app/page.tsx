import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { EvidenceField } from "@/components/home/evidence-field";
import { JuryConsole } from "@/components/home/jury-console";
import { AttackScroll } from "@/components/home/attack-scroll";
import { StepsScroll } from "@/components/home/steps-scroll";
import { Magnetic, Marquee, Reveal, RevealGroup, RevealItem, SplitWords, SplitWordsOnScroll } from "@/components/motion/primitives";
import { ButtonLink } from "@/components/ui/button";
import { Panel, SpecRow, SpecTable } from "@/components/ui/panel";
import { Stat } from "@/components/ui/stat";
import { getDefaultVaultName, listJurors } from "@/lib/data";

const chips = [
  "2-of-3 threshold key",
  "Hedera scheduled transactions",
  "Sealed commit and reveal",
  "Rules live in ENS",
  "ERC-8004 identity",
  "HCS-14 agent IDs",
  "Browser-side replay",
  "Prompt-injection tested",
];

const spec: [string, string][] = [
  ["signatures required", "2 of 3"],
  ["keys held by the app", "0"],
  ["independent models", "3"],
  ["enforced by", "hedera"],
  ["record", "hcs topic"],
  ["rules source", "ens"],
];

export default async function Home() {
  const [vaultName, jurors] = await Promise.all([getDefaultVaultName(), listJurors()]);

  return (
    <div className="space-y-28 sm:space-y-36">
      <section className="relative overflow-x-clip pt-4 lg:pt-10">
        {/* The field spans the headline block only, so tiles never reach the console. */}
        <div className="relative mx-auto flex min-h-[32rem] max-w-5xl items-center px-2 py-14 lg:min-h-[40rem] lg:py-24">
          <div className="hero-glow" aria-hidden />
          <EvidenceField />
          <div className="relative z-10 mx-auto max-w-3xl text-center">
          <Reveal delay={0.05}>
            <p className="label mb-8 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
              <span className="size-1 rounded-full bg-allow" aria-hidden />
              live on hedera testnet
            </p>
          </Reveal>

          <h1 className="display text-[clamp(2.75rem,8.5vw,5.5rem)]">
            <SplitWords text="No AI moves your money" delay={0.15} />
            <br />
            <SplitWords text="alone." delay={0.45} highlight={["alone"]} />
          </h1>

          <Reveal delay={0.6}>
            <p className="mx-auto mt-7 max-w-xl text-[16px] leading-relaxed text-muted">
              A jury of three independent AI agents sits between a trading agent and the vault. The vault&rsquo;s key needs two of three juror
              signatures, and Hedera enforces it.
            </p>
          </Reveal>

          <Reveal delay={0.7}>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Magnetic strength={0.2}>
                <ButtonLink href={`/vault/${vaultName}`} size="lg">
                  Enter the live vault <ArrowRight className="size-3.5" aria-hidden />
                </ButtonLink>
              </Magnetic>
              <ButtonLink href="/decision/d-91e0d5?live=1" size="lg" variant="secondary">
                Watch a decision
              </ButtonLink>
            </div>
          </Reveal>
          </div>
        </div>

        <Reveal delay={0.3} className="mt-6 sm:mt-10">
          <JuryConsole />
        </Reveal>
      </section>

      <section aria-label="What it uses" className="border-y border-line py-5">
        <Marquee duration={50}>
          {chips.map((c) => (
            <span key={c} className="label shrink-0 whitespace-nowrap px-6">
              {c}
              <span className="ml-6 text-line-strong">/</span>
            </span>
          ))}
        </Marquee>
      </section>

      <section aria-labelledby="how">
        <Reveal className="mb-16 max-w-2xl">
          <p className="label mb-5 text-accent">
            <span className="text-line-strong">// </span>how it works
          </p>
          <h2 id="how" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="A decision takes a minute and leaves a proof behind." highlight={["proof"]} />
          </h2>
        </Reveal>
        <StepsScroll />
      </section>

      <section aria-labelledby="spec" className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <Reveal>
          <p className="label mb-5 text-accent">
            <span className="text-line-strong">// </span>the guarantee
          </p>
          <h2 id="spec" className="display text-[clamp(2rem,5vw,3rem)]">
            <SplitWordsOnScroll text="The app cannot fake a quorum." highlight={["cannot"]} />
          </h2>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-muted">
            The orchestrator holds no juror key. Each juror reads the proposal from the Hedera topic rather than from us, fetches its own evidence,
            and signs with its own key. Two independent services must agree before a single token moves.
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <Panel spotlight>
            <SpecTable>
              {spec.map(([k, v]) => (
                <SpecRow key={k} label={k} value={v} />
              ))}
            </SpecTable>
          </Panel>
        </Reveal>
      </section>

      <section aria-labelledby="jurors">
        <Reveal className="mb-12 max-w-2xl">
          <p className="label mb-5 text-accent">
            <span className="text-line-strong">// </span>the jury
          </p>
          <h2 id="jurors" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="Three jurors that cannot be fooled by the same trick." highlight={["same", "trick"]} />
          </h2>
          <p className="mt-6 text-[15px] leading-relaxed text-muted">
            Each has its own key, its own model from a different company, and sees different evidence.
          </p>
        </Reveal>

        <RevealGroup className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3" stagger={0.1}>
          {jurors.map((j) => (
            <RevealItem key={j.name}>
              <Link href={`/juror/${j.name}`} className="spotlight group flex h-full flex-col bg-surface p-6 transition-colors hover:bg-raised">
                <div className="flex items-center justify-between">
                  <span className="label text-accent">{j.role}</span>
                  <ArrowUpRight className="size-3.5 text-faint transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-fg" aria-hidden />
                </div>
                <p className="headline mt-5 text-[20px]">{j.tagline}</p>
                <ul className="mt-6 flex-1 space-y-2.5">
                  {j.sees.map((s) => (
                    <li key={s} className="flex gap-2.5 font-mono text-[11px] leading-relaxed text-muted">
                      <span className="text-line-strong">·</span>
                      {s}
                    </li>
                  ))}
                </ul>
                <p className="label mt-7 border-t border-line pt-4">{j.company} model · own key</p>
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      <section aria-labelledby="attack">
        <Reveal className="mb-12 max-w-2xl">
          <p className="label mb-5 text-accent">
            <span className="text-line-strong">// </span>the split that matters
          </p>
          <h2 id="attack" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="A poisoned headline reaches one juror." highlight={["one", "juror"]} />
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <AttackScroll />
        </Reveal>
      </section>

      <section aria-label="Numbers">
        <RevealGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.08}>
          <RevealItem>
            <Stat label="signatures to move money" count={2} suffix=" / 3" tone="accent" hint="Enforced by Hedera, not by us" />
          </RevealItem>
          <RevealItem>
            <Stat label="independent models" count={3} hint="Three different companies" />
          </RevealItem>
          <RevealItem>
            <Stat label="benchmark scenarios" count={24} hint="12 attacks, 12 legitimate" />
          </RevealItem>
          <RevealItem>
            <Stat label="keys held by the app" count={0} tone="allow" hint="It cannot fake a quorum" />
          </RevealItem>
        </RevealGroup>
      </section>

      <section>
        <Reveal>
          <Panel spotlight className="relative overflow-hidden px-8 py-14 sm:px-14 sm:py-20">
            <div className="absolute -right-32 -top-32 size-96 rounded-full bg-accent/10 blur-[90px]" aria-hidden />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <h2 className="display text-[clamp(2rem,5vw,3.25rem)]">
                  Don&rsquo;t trust us. <span className="text-accent">Replay it.</span>
                </h2>
                <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted">
                  The replay page recomputes every hash straight from the Hedera mirror node, in your browser, and compares each line with our
                  database. Tamper with a vote and the line turns red.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <Magnetic strength={0.2}>
                  <ButtonLink href="/replay/d-91e0d5" size="lg">
                    Open a replay <ArrowRight className="size-3.5" aria-hidden />
                  </ButtonLink>
                </Magnetic>
                <ButtonLink href="/benchmark" size="lg" variant="ghost">
                  See the benchmark
                </ButtonLink>
              </div>
            </div>
          </Panel>
        </Reveal>
      </section>
    </div>
  );
}
