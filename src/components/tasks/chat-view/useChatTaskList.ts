import { useEffect, useMemo } from "react";
import {
  filterTasksForChatSearch,
  sortTasksForChatList,
} from "@/lib/taskBoardQuery";
import type { OpenClosedFilter } from "@/lib/taskFilters";
import type { ChatTask } from "./chatViewTypes";

/**
 * The chat list's searched, counted and sorted tasks, the selected task, and
 * (on desktop) the first listed task selected when the selection is gone.
 */
export function useChatTaskList({
  tasks,
  listSearch,
  openClosedFilter,
  selectedTaskId,
  onSelectTask,
  isMobile,
}: {
  tasks: Array<ChatTask>;
  listSearch: string;
  openClosedFilter: OpenClosedFilter;
  selectedTaskId: string | null;
  onSelectTask: (task: ChatTask | null) => void;
  isMobile: boolean;
}) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const searchedTasks = useMemo(
    () => filterTasksForChatSearch(tasks, listSearch),
    [tasks, listSearch],
  );

  const tabCounts = useMemo(
    () => ({
      all: searchedTasks.length,
      open: searchedTasks.filter((task) => task.status !== "done").length,
      done: searchedTasks.filter((task) => task.status === "done").length,
    }),
    [searchedTasks],
  );

  const filteredTasks = useMemo(() => {
    const byOpenClosed =
      openClosedFilter === "all"
        ? searchedTasks
        : openClosedFilter === "done"
          ? searchedTasks.filter((task) => task.status === "done")
          : searchedTasks.filter((task) => task.status !== "done");
    return sortTasksForChatList(byOpenClosed, today);
  }, [searchedTasks, openClosedFilter, today]);

  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  useEffect(() => {
    if (isMobile) {
      return;
    }
    const stillPresent = Boolean(
      selectedTaskId && tasks.some((task) => task.id === selectedTaskId),
    );
    const nextTask = filteredTasks[0];
    if (!stillPresent && nextTask && nextTask.id !== selectedTaskId) {
      onSelectTask(nextTask);
    }
  }, [isMobile, selectedTaskId, tasks, filteredTasks, onSelectTask]);

  return { today, tabCounts, filteredTasks, selectedTask };
}
