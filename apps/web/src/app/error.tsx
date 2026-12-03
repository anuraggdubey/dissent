"use client";

import { ErrorState } from "@/components/ui/states";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return <ErrorState title="This page failed to load" body={error.message || "Check the status page, then try again."} onRetry={reset} />;
}
