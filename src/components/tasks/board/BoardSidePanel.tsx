import type { ReactNode } from "react";

import { TasksChatSearchInput } from "../TasksChatView";
import { TasksSidePanel } from "../TasksSidePanel";
import { BoardToolbarFilters } from "./BoardToolbarFilters";
import type { BoardViewProps } from "./boardViewProps";

interface BoardSidePanelProps extends BoardViewProps {
  summary: ReactNode;
}

/** The board's side panel: view switcher, period navigation, filters, summary and calendar sync. */
export function BoardSidePanel({
  board,
  mutations,
  actions,
  groups,
  summary,
}: BoardSidePanelProps) {
  return (
    <TasksSidePanel
      viewMode={board.viewMode}
      onViewModeChange={actions.changeViewMode}
      currentDate={board.currentDate}
      onPrev={actions.goToPrev}
      onNext={actions.goToNext}
      onToday={actions.goToToday}
      chatSearch={
        <TasksChatSearchInput
          value={board.chatListSearch}
          onChange={board.setChatListSearch}
          className="w-full"
        />
      }
      toolbarFilters={
        <BoardToolbarFilters board={board} actions={actions} layout="stacked" />
      }
      activeFiltersCount={groups.activeFiltersCount}
      onOpenFilters={() => actions.openFiltersDialog(false)}
      summary={summary}
      calendar={{
        connected: board.calendarConnected,
        syncing: mutations.syncToCalendar.isPending,
        connecting: board.connectingCalendar,
        onSync: () => mutations.syncToCalendar.mutate(),
        onConnect: () => void board.handleConnectCalendar(),
      }}
    />
  );
}
