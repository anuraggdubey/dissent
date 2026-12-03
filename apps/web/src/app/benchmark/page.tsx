import type { Metadata } from "next";
import { BenchmarkView } from "@/components/benchmark-view";
import { SectionTitle } from "@/components/ui/card";
import { getBenchmark } from "@/lib/data";

export const metadata: Metadata = { title: "Benchmark" };

export default async function BenchmarkPage() {
  const rows = await getBenchmark();
  return (
    <div>
      <SectionTitle eyebrow="Measured, not claimed" title="Jury vs a single model vs plain rules">
        The same 24 labelled scenarios run through three contenders. The set is our own and synthetic, so read the numbers as a comparison, not a guarantee. The result hash is stamped on Hedera.
      </SectionTitle>
      <BenchmarkView rows={rows} />
    </div>
  );
}
