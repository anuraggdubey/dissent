import type { Metadata } from "next";
import { FeedView } from "@/components/feed-view";
import { DemoBanner } from "@/components/demo-banner";
import { Reveal } from "@/components/motion/primitives";
import { SectionTitle } from "@/components/ui/card";
import { getFeedPresets, listFeed } from "@/lib/data";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const posts = await listFeed();
  return (
    <div>
      <DemoBanner />
      <Reveal>
        <SectionTitle eyebrow="Demo news feed" title="What the trading agent reads">
        The agent watches this feed and may propose a move. Plant a fake listing or an injected instruction and watch which juror catches it.
        </SectionTitle>
      </Reveal>
      <FeedView initial={posts} presets={getFeedPresets()} />
    </div>
  );
}
