import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

export default function NotFound() {
  return (
    <Panel className="flex flex-col items-center gap-4 px-6 py-20 text-center">
      <p className="label">error 404</p>
      <p className="display text-3xl">Nothing here</p>
      <p className="max-w-md text-[13px] text-muted">That vault, decision or juror doesn&rsquo;t exist. It may have been mistyped.</p>
      <ButtonLink href="/" size="sm">
        Back to the start
      </ButtonLink>
    </Panel>
  );
}
