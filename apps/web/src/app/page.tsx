import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { EvidenceField } from "@/components/home/evidence-field";
import { JuryConsole } from "@/components/home/jury-console";
import { AttackScroll } from "@/components/home/attack-scroll";
import { StepsScroll } from "@/components/home/steps-scroll";
import { CountUp, Magnetic, Marquee, Reveal, RevealGroup, RevealItem, SplitWords, SplitWordsOnScroll } from "@/components/motion/primitives";
import { ButtonLink } from "@/components/ui/button";
import { FigureCard, MediaCard, SplitCard } from "@/components/ui/cards";
import { Panel } from "@/components/ui/panel";


import { getDefaultVaultName, listJurors } from "@/lib/data";

// chain reads the chain, source checks who signed, skeptic weighs what is stacked up.
const JUROR_IMAGE: Record<string, string> = { chain: "/hero/c-board.webp", source: "/hero/c-seal.webp", skeptic: "/hero/c-glass.webp" };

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

const SPEC: [string, string][] = [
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
      <section className="relative mx-[calc(50%-50vw)] w-[100vw] overflow-x-clip">
        <div className="relative mx-auto flex min-h-[30rem] w-full items-center px-5 py-10 sm:px-8 lg:min-h-[36rem] lg:py-14">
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

        {/* The console returns to the content column; only the field is full-bleed. */}
        <Reveal delay={0.3} className="mx-auto w-full max-w-[72rem] px-5 sm:px-8">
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

      <section aria-labelledby="spec">
        <Reveal className="mb-10 max-w-2xl">
          <p className="label mb-5 text-accent">
            <span className="text-line-strong">// </span>the guarantee
          </p>
          <h2 id="spec" className="display text-[clamp(2rem,5vw,3rem)]">
            <SplitWordsOnScroll text="The app cannot fake a quorum." highlight={["cannot"]} />
          </h2>
        </Reveal>
        <Reveal delay={0.08}>
          <SplitCard
            image="/hero/c-vault.webp"
            topLeft="vault study — 001"
            topRight="2 of 3"
            eyebrow="enforced by hedera"
            title="Two independent services must agree."
            action={{ label: "Open the live vault", note: "Rules, key and decisions", href: `/vault/${vaultName}` }}
          >
            <p className="text-[14px] leading-relaxed text-muted">
              The orchestrator holds no juror key. Each juror reads the proposal from the Hedera topic rather than from us, fetches its own
              evidence, and signs with its own key.
            </p>
            <dl className="mt-6 border-t border-line">
              {SPEC.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-2.5">
                  <dt className="label">{k}</dt>
                  <dd className="tabular font-mono text-[13px]">{v}</dd>
                </div>
              ))}
            </dl>
          </SplitCard>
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

        <RevealGroup className="grid gap-4 md:grid-cols-3" stagger={0.1}>
          {jurors.map((j, i) => (
            <RevealItem key={j.name} className="h-full">
              <MediaCard
                href={`/juror/${j.name}`}
                image={JUROR_IMAGE[j.role]!}
                indexLabel={`juror ${String(i + 1).padStart(2, "0")}`}
                cornerLabel={`0${i + 1} / 03`}
                eyebrow={`${j.role} juror`}
                title={j.tagline}
                points={j.sees}
                token={<span className="text-[13px] font-semibold uppercase">{j.role[0]}</span>}
                footer={
                  <>
                    <span className="label">{j.company} model</span>
                    <span className="label text-accent">own key →</span>
                  </>
                }
              />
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
          <RevealItem className="h-full">
            <FigureCard label="signatures to move money" tone="accent" hint="Enforced by Hedera, not by us"><CountUp value={2} /> / 3</FigureCard>
          </RevealItem>
          <RevealItem>
            <FigureCard label="independent models" hint="Three different companies"><CountUp value={3} /></FigureCard>
          </RevealItem>
          <RevealItem>
            <FigureCard label="benchmark scenarios" hint="12 attacks, 12 legitimate"><CountUp value={24} /></FigureCard>
          </RevealItem>
          <RevealItem>
            <FigureCard label="keys held by the app" tone="allow" hint="It cannot fake a quorum"><CountUp value={0} /></FigureCard>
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
