import type { Task } from "../taskTypes";
import type { BoardActions } from "./useBoardActions";
import type { BoardMutations } from "./useBoardMutations";
import type { WeeklyBoardData } from "./useWeeklyTaskBoard";

/** The tasks each part of the board shows. */
export interface BoardTaskGroups {
  backlogTasks: Array<Task>;
  currentRangeTasks: Array<Task>;
  dailyTasks: Array<Task>;
  weekDays: Array<Date>;
  activeFiltersCount: number;
}

/** What every part of the board receives from the board component. */
export interface BoardViewProps {
  board: WeeklyBoardData;
  mutations: BoardMutations;
  actions: BoardActions;
  groups: BoardTaskGroups;
}
