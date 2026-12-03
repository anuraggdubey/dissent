import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./button";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <Inbox className="size-5 text-faint" aria-hidden />
      <p className="headline text-base">{title}</p>
      {body && <p className="max-w-md text-[13px] text-muted">{body}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel flex flex-col items-center gap-3 rounded-xl border-block/30 px-6 py-16 text-center">
      <AlertTriangle className="size-5 text-block" aria-hidden />
      <p className="headline text-base">{title}</p>
      {body && <p className="max-w-md text-[13px] text-muted">{body}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
