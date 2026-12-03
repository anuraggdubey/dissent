import type { Metadata } from "next";
import { StatusView } from "@/components/status-view";
import { SectionTitle } from "@/components/ui/card";
import { getStatus } from "@/lib/data";

export const metadata: Metadata = { title: "Status" };

export default async function StatusPage() {
  const checks = await getStatus();
  return (
    <div>
      <SectionTitle eyebrow="Health" title="Every dependency, green or red">
        Run this before a demo. It checks the mirror node, the HCS topic, Sepolia ENS, the database, OpenRouter and each juror.
      </SectionTitle>
      <StatusView initial={checks} />
    </div>
  );
}
