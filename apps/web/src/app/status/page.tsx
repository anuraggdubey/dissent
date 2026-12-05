import type { Metadata } from "next";
import { StatusView } from "@/components/status-view";
import { getStatusWithHistory } from "@/lib/data";

export const metadata: Metadata = { title: "Status" };
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const { checks, history } = await getStatusWithHistory();
  return (
    <div>
      <StatusView initial={checks} initialHistory={history} />
    </div>
  );
}
