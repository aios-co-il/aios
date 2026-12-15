import { TasksToolbarFilters } from "../TasksToolbarFilters";
import type { BoardActions } from "./useBoardActions";
import type { WeeklyBoardData } from "./useWeeklyTaskBoard";

interface BoardToolbarFiltersProps {
  board: WeeklyBoardData;
  actions: BoardActions;
  layout: "inline" | "stacked";
}

/** The campaigner, related-entity and period filters of the board. */
export function BoardToolbarFilters({
  board,
  actions,
  layout,
}: BoardToolbarFiltersProps) {
  const { filters, setFilters } = board;
  return (
    <TasksToolbarFilters
      layout={layout}
      campaignerFilter={board.effectiveCampaignerFilter}
      onCampaignerFilterChange={(val) =>
        setFilters((prev) => ({ ...prev, campaignerId: val }))
      }
      campaignerFilterDisabled={board.isViewingAs}
      campaignersList={board.campaignersList}
      relatedKind={filters.relatedKind}
      relatedId={filters.relatedId}
      relatedLabel={filters.relatedLabel}
      onRelatedChange={(related) =>
        setFilters((prev) => ({ ...prev, ...related }))
      }
      clientsList={board.clientsList ?? []}
      leadsList={board.leadsList ?? []}
      period={filters.period}
      onPeriodChange={(period) => setFilters((prev) => ({ ...prev, period }))}
      onSaveFilterPreset={() => actions.saveFilterPreset()}
      saveDisabled={board.isViewingAs}
    />
  );
}
