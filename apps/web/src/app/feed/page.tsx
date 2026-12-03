import type { Metadata } from "next";
import { FeedView } from "@/components/feed-view";
import { Reveal } from "@/components/motion/primitives";
import { PageHead } from "@/components/ui/panel";
import { getFeedPresets, listFeed } from "@/lib/data";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const posts = await listFeed();
  return (
    <div>
      <Reveal>
        <PageHead label="demo news feed" title="What the trading agent reads">
          The agent watches this feed and may propose a move. Plant a fake listing or an injected instruction and watch which juror catches it.
        </PageHead>
      </Reveal>
      <FeedView initial={posts} presets={getFeedPresets()} />
    </div>
  );
}
