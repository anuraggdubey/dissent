import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./button";
import { Card } from "./card";

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Inbox className="size-8 text-muted" aria-hidden />
      <p className="font-serif text-xl">{title}</p>
      {body && <p className="max-w-md text-sm text-muted">{body}</p>}
      {action}
    </Card>
  );
}

export function ErrorState({ title = "Something went wrong", body, onRetry }: { title?: string; body?: string; onRetry?: () => void }) {
  return (
    <Card role="alert" className="flex flex-col items-center gap-3 border-block/40 px-6 py-14 text-center">
      <AlertTriangle className="size-8 text-block" aria-hidden />
      <p className="font-serif text-xl">{title}</p>
      {body && <p className="max-w-md text-sm text-muted">{body}</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}
