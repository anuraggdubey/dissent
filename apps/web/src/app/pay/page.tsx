import type { Metadata } from "next";
import { Suspense } from "react";
import { PayFlow } from "@/components/pay/pay-flow";
import { Reveal } from "@/components/motion/primitives";
import { PageHead } from "@/components/ui/panel";
import { getVault, listDecisions } from "@/lib/data";
import { getSite } from "@/lib/server/site";

export const metadata: Metadata = { title: "Pay" };
export const dynamic = "force-dynamic";

export default async function PayPage() {
  const site = await getSite();
  const [vault, decisions] = await Promise.all([getVault(site.vaultName).catch(() => null), listDecisions(site.vaultName).catch(() => [])]);
  return (
    <div>
      <Reveal>
        <PageHead label="agent payments" title="An agent asks to pay. The jury decides.">
          Send a payment request and watch it cross every checkpoint live: ENS rules, three independent jurors, a two-of-three Hedera signature, and the receipt.
        </PageHead>
      </Reveal>
      <Suspense>
        <PayFlow
          vaultName={site.vaultName}
          vaultAccount={site.vaultAccount}
          paused={vault?.rules.paused ?? false}
          recent={decisions.slice(0, 5).map((d) => ({ id: d.id, title: d.title, status: d.status }))}
        />
      </Suspense>
    </div>
  );
}
