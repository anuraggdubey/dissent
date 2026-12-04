import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/motion/primitives";
import { ReplayView } from "@/components/replay/replay-view";
import { PageHead } from "@/components/ui/panel";
import { getReplay } from "@/lib/data";

export const metadata: Metadata = { title: "Replay" };

export default async function ReplayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const replay = await getReplay(id);
  if (!replay) notFound();

  return (
    <div>
      <Reveal>
        <PageHead label="replay" title={replay.decision.title}>
          Every message below is fetched from the Hedera topic and every hash recomputed in your browser, then compared with our database.{" "}
          <Link href={`/decision/${id}`} className="text-accent hover:underline">
            Back to the decision
          </Link>
        </PageHead>
      </Reveal>
      <ReplayView decision={replay.decision} events={replay.events} verify={replay.verify} />
    </div>
  );
}
