import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function NotFound() {
  return (
    <EmptyState
      title="Nothing here"
      body="That vault, decision or juror doesn't exist. It may have been mistyped."
      action={<ButtonLink href="/">Back to the start</ButtonLink>}
    />
  );
}
