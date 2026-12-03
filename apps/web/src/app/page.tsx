import { ArrowRight, ArrowUpRight, ScanSearch } from "lucide-react";
import Link from "next/link";
import { DemoBanner } from "@/components/demo-banner";
import { HeroJury } from "@/components/hero-jury";
import { AttackScroll } from "@/components/home/attack-scroll";
import { StepsScroll } from "@/components/home/steps-scroll";
import { Magnetic, Marquee, Parallax, Reveal, RevealGroup, RevealItem, SplitWords, SplitWordsOnScroll, TiltCard } from "@/components/motion/primitives";
import { ButtonLink } from "@/components/ui/button";
import { Card, Eyebrow } from "@/components/ui/card";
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

export default async function Home() {
  const [vaultName, jurors] = await Promise.all([getDefaultVaultName(), listJurors()]);

  return (
    <div className="space-y-32 sm:space-y-40">
      <section className="grid items-center gap-16 pt-4 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-10">
        <div>
          <DemoBanner />
          <Reveal delay={0.05} className="mb-7 flex justify-center lg:justify-start">
            <Eyebrow>
              <span className="size-1.5 rounded-full bg-allow pulse-ring" aria-hidden />
              Live on Hedera testnet
            </Eyebrow>
          </Reveal>

          <h1 className="display text-center text-[clamp(2.75rem,8vw,4.75rem)] lg:text-left">
            <SplitWords text="No AI moves your money" delay={0.15} />
            <br />
            <SplitWords text="alone." delay={0.45} highlight={["alone."]} />
          </h1>

          <Reveal delay={0.6} className="mx-auto mt-7 max-w-xl text-center text-[17px] leading-relaxed text-muted lg:mx-0 lg:text-left">
            <p>
              Dissent puts a jury of three independent AI agents between a trading agent and the vault. The vault&rsquo;s key needs two of three juror
              signatures. Every vote is sealed on-chain, and anyone can check the record.
            </p>
          </Reveal>

          <Reveal delay={0.72} className="mt-9 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Magnetic>
              <ButtonLink href={`/vault/${vaultName}`} size="lg">
                Enter the live vault <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </Magnetic>
            <Magnetic strength={0.2}>
              <ButtonLink href="/decision/d-91e0d5?live=1" size="lg" variant="secondary">
                Watch a decision
              </ButtonLink>
            </Magnetic>
          </Reveal>
        </div>

        <Parallax speed={0.12}>
          <HeroJury />
        </Parallax>
      </section>

      <section aria-label="What it uses">
        <Marquee duration={44}>
          {chips.map((c) => (
            <span key={c} className="shrink-0 whitespace-nowrap rounded-full border border-line bg-surface px-5 py-2.5 text-[13px] text-muted shadow-soft">
              {c}
            </span>
          ))}
        </Marquee>
      </section>

      <section aria-labelledby="how">
        <Reveal className="mb-14 max-w-2xl">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">How it works</p>
          <h2 id="how" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="A decision takes a minute and leaves a proof behind." highlight={["proof"]} />
          </h2>
        </Reveal>
        <StepsScroll />
      </section>

      <section aria-labelledby="jurors">
        <Reveal className="mb-12 max-w-2xl">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">The jury</p>
          <h2 id="jurors" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="Three jurors that cannot be fooled by the same trick." highlight={["same", "trick."]} />
          </h2>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            Each has its own key, its own model from a different company, and sees different evidence.
          </p>
        </Reveal>

        <RevealGroup className="grid gap-4 md:grid-cols-3" stagger={0.1}>
          {jurors.map((j) => (
            <RevealItem key={j.name}>
              <TiltCard max={4}>
                <Link href={`/juror/${j.name}`} className="group block h-full">
                  <Card className="flex h-full flex-col p-6 transition-all duration-300 group-hover:border-accent/35 group-hover:shadow-float">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">{j.role}</span>
                      <ArrowUpRight className="size-4 text-faint transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" aria-hidden />
                    </div>
                    <p className="headline mt-4 text-[22px] leading-snug">{j.tagline}</p>
                    <ul className="mt-6 flex-1 space-y-2 text-[13px] text-muted">
                      {j.sees.map((s) => (
                        <li key={s} className="flex gap-2">
                          <ScanSearch className="mt-0.5 size-3.5 shrink-0 text-accent/60" aria-hidden />
                          {s}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-6 border-t border-line pt-4 font-mono text-[11px] text-faint">{j.company} model · own Hedera key</p>
                  </Card>
                </Link>
              </TiltCard>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      <section aria-labelledby="attack">
        <Reveal className="mb-12 max-w-2xl">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">The split that matters</p>
          <h2 id="attack" className="display text-[clamp(2rem,5vw,3.25rem)]">
            <SplitWordsOnScroll text="A poisoned headline reaches one juror." highlight={["one", "juror."]} />
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <AttackScroll />
        </Reveal>
      </section>

      <section aria-label="Numbers">
        <RevealGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.08}>
          <RevealItem>
            <Stat label="Signatures to move money" count={2} suffix=" of 3" tone="accent" hint="Enforced by Hedera, not by us" />
          </RevealItem>
          <RevealItem>
            <Stat label="Independent models" count={3} hint="Three different companies" />
          </RevealItem>
          <RevealItem>
            <Stat label="Benchmark scenarios" count={24} hint="12 attacks, 12 legitimate" />
          </RevealItem>
          <RevealItem>
            <Stat label="Keys held by the app" count={0} tone="allow" hint="The orchestrator cannot fake a quorum" />
          </RevealItem>
        </RevealGroup>
      </section>

      <section>
        <Reveal>
          <Card className="relative overflow-hidden rounded-[2.5rem] border-transparent bg-fg p-10 text-canvas sm:p-16">
            <div className="absolute -right-24 -top-24 size-80 rounded-full bg-accent/30 blur-3xl" aria-hidden />
            <div className="absolute -bottom-32 -left-16 size-80 rounded-full bg-accent-2/20 blur-3xl" aria-hidden />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <h2 className="display text-[clamp(2rem,5vw,3.25rem)]">
                  Don&rsquo;t trust us. <span className="text-accent-2">Replay it.</span>
                </h2>
                <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-canvas/65">
                  The replay page recomputes every hash straight from the Hedera mirror node, in your browser, and compares each line with our database.
                  Tamper with a vote and the line turns red.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <Magnetic>
                  <ButtonLink href="/replay/d-91e0d5" size="lg" className="bg-canvas text-fg hover:bg-canvas/90">
                    Open a replay <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                </Magnetic>
                <ButtonLink href="/benchmark" size="lg" variant="ghost" className="text-canvas/70 hover:bg-canvas/10 hover:text-canvas">
                  See the benchmark
                </ButtonLink>
              </div>
            </div>
          </Card>
        </Reveal>
      </section>
    </div>
  );
}
