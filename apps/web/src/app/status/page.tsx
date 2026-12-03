import type { Metadata } from "next";
import { Reveal } from "@/components/motion/primitives";
import { StatusView } from "@/components/status-view";
import { PageHead } from "@/components/ui/panel";
import { getStatus } from "@/lib/data";

export const metadata: Metadata = { title: "Status" };

export default async function StatusPage() {
  const checks = await getStatus();
  return (
    <div>
      <Reveal>
        <PageHead label="health" title="Every dependency, green or red">
          Run this before a demo. It checks the mirror node, the HCS topic, Sepolia ENS, the database, OpenRouter and each juror.
        </PageHead>
      </Reveal>
      <StatusView initial={checks} />
    </div>
  );
}
