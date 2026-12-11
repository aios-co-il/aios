import { useAddTask } from "./useAddTask";
import { useCalendarEventMutations } from "./useCalendarEventMutations";
import { useTaskAssignmentMutations } from "./useTaskAssignmentMutations";
import { useTaskScheduleMutations } from "./useTaskScheduleMutations";
import { useTaskStatusMutations } from "./useTaskStatusMutations";
import type { WeeklyBoardData } from "./useWeeklyTaskBoard";

/** Every write the board makes. */
export function useBoardMutations(board: WeeklyBoardData) {
  const { tenantId, setLocalTasks } = board;
  const addTask = useAddTask({
    tenantId,
    clientsList: board.clientsList,
    selectedAgency: board.selectedAgency,
    firstAgencyId: board.firstAgencyId,
    primaryCampaignerId: board.primaryCampaignerId,
    mySalesPersonId: board.mySalesPersonId,
    boardUserId: board.boardUserId,
    isViewingAs: board.isViewingAs,
    authenticatedUserId: board.authenticatedUserId,
    setLocalTasks,
  });
  const status = useTaskStatusMutations(tenantId, setLocalTasks);
  const schedule = useTaskScheduleMutations(tenantId, setLocalTasks);
  const assignment = useTaskAssignmentMutations(tenantId, board, setLocalTasks);
  const calendar = useCalendarEventMutations(tenantId, () => {
    board.setCalendarEventDialogOpen(false);
    board.setSelectedCalendarEvent(null);
  });

  return { addTask, ...status, ...schedule, ...assignment, ...calendar };
}

export type BoardMutations = ReturnType<typeof useBoardMutations>;
