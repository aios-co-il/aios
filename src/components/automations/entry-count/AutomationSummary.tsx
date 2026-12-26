import { ArrowRight } from "lucide-react";

import { EntryCount } from "./EntryCount";

type AutomationSummaryProps = {
  automationId: string;
  triggerLabel: string;
  actionLabel: string | null;
};

/** An automation card's summary line: trigger → action, and its entry count. */
export function AutomationSummary({
  automationId,
  triggerLabel,
  actionLabel,
}: AutomationSummaryProps) {
  return (
    <div className="flex items-center gap-1 mt-1">
      <span className="text-[11px] text-muted-foreground">{triggerLabel}</span>
      {actionLabel && (
        <>
          <ArrowRight className="h-2.5 w-2.5 text-muted-foreground/50 shrink-0" />
          <span className="text-[11px] text-muted-foreground">
            {actionLabel}
          </span>
        </>
      )}
      <span className="mr-auto">
        <EntryCount automationId={automationId} />
      </span>
    </div>
  );
}
