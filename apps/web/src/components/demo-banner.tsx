import { MOCK_MODE } from "@/lib/mock";

export function DemoBanner() {
  if (!MOCK_MODE) return null;
  return (
    <div className="border-b border-warn/30 bg-warn-soft px-4 py-1.5 text-center text-xs text-warn">
      Preview with sample data. Live Hedera, ENS and AI results are wired in as the backend lands.
    </div>
  );
}
