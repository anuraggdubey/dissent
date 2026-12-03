import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./button";
import { Card } from "./card";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-raised text-muted">
        <Inbox className="size-5" aria-hidden />
      </span>
      <p className="headline text-xl">{title}</p>
      {body && <p className="max-w-md text-sm text-muted">{body}</p>}
      {action}
    </Card>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-3 border-block/30 px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-block-soft text-block">
        <AlertTriangle className="size-5" aria-hidden />
      </span>
      <p className="headline text-xl">{title}</p>
      {body && <p className="max-w-md text-sm text-muted">{body}</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}
