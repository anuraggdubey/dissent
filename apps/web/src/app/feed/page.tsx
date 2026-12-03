import type { Metadata } from "next";
import { FeedView } from "@/components/feed-view";
import { SectionTitle } from "@/components/ui/card";
import { getFeedPresets, listFeed } from "@/lib/data";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const posts = await listFeed();
  return (
    <div>
      <SectionTitle eyebrow="Demo news feed" title="What the trading agent reads">
        The agent watches this feed and may propose a move. Plant a fake listing or an injected instruction and watch which juror catches it.
      </SectionTitle>
      <FeedView initial={posts} presets={getFeedPresets()} />
    </div>
  );
}
