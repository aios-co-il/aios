import { Button } from "@/components/ui/button";
import { clientUpdatesEmptyMessage } from "./clientUpdatesEmptyMessage";

import type { DateRange } from "./clientUpdatesEmptyMessage";

interface ClientUpdatesEmptyStateProps {
  dateFilter: DateRange;
  filtersActive: boolean;
  onShowAll: () => void;
}

export function ClientUpdatesEmptyState({
  dateFilter,
  filtersActive,
  onShowAll,
}: ClientUpdatesEmptyStateProps) {
  const canWiden = filtersActive || dateFilter !== "all";
  return (
    <div className="rounded-lg border border-dashed border-border/70 bg-card p-4 text-center text-sm text-muted-foreground space-y-2">
      <p>{clientUpdatesEmptyMessage(dateFilter, filtersActive)}</p>
      {canWiden && (
        <Button variant="outline" size="sm" onClick={onShowAll}>
          הצג את כל העדכונים
        </Button>
      )}
    </div>
  );
}
