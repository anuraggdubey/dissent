import type { Metadata } from "next";
import { BenchmarkView } from "@/components/benchmark-view";
import { Reveal } from "@/components/motion/primitives";
import { PageHead } from "@/components/ui/panel";
import { EmptyState } from "@/components/ui/states";
import { getBenchmark, getBenchmarkMeta } from "@/lib/data";

export const metadata: Metadata = { title: "Benchmark" };

export default async function BenchmarkPage() {
  const [rows, meta] = await Promise.all([getBenchmark(), getBenchmarkMeta()]);
  return (
    <div>
      <Reveal>
        <PageHead label="measured, not claimed" title="Jury vs a single model vs plain rules">
          The same 24 labelled scenarios run through three contenders. The set is our own and synthetic, so read the numbers as a comparison, not a
          guarantee. The result hash is stamped on Hedera.
        </PageHead>
      </Reveal>
      {rows.length === 0 ? (
        <EmptyState title="No benchmark run yet" body="Run pnpm --filter @dissent/scripts bench once to store the first run and stamp its hash on Hedera." />
      ) : (
        <BenchmarkView rows={rows} hash={meta.hash} />
      )}
    </div>
  );
}
