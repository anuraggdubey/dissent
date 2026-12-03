import { MOCK_MODE } from "@/lib/mock";

export function DemoBanner() {
  if (!MOCK_MODE) return null;
  return (
    <p className="mx-auto mb-6 w-fit rounded-full border border-warn/25 bg-warn-soft px-4 py-1.5 text-center text-[11px] font-medium text-warn">
      Preview with sample data · live Hedera, ENS and AI results land with the backend
    </p>
  );
}
