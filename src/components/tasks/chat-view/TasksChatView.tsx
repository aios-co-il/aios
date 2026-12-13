import { useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { ChatDetailDialog, ChatDetailPanel } from "./ChatDetailPane";
import { ChatListHeader } from "./ChatListHeader";
import { ChatTaskList } from "./ChatTaskList";
import type { TasksChatViewProps } from "./chatViewTypes";
import { useChatTaskList } from "./useChatTaskList";

/** Tasks as a chat-style list beside the selected task's panel (a dialog on mobile). */
export function TasksChatView(props: TasksChatViewProps) {
  const {
    tasks,
    selectedTaskId,
    onSelectTask,
    onOpenClosedFilterChange,
    onListSearchChange,
    openClosedFilter = "open",
  } = props;
  const isMobile = useIsMobile();
  const [uncontrolledSearch, setUncontrolledSearch] = useState("");
  const listSearch = onListSearchChange
    ? (props.listSearch ?? "")
    : uncontrolledSearch;
  const setListSearch = onListSearchChange ?? setUncontrolledSearch;
  const setOpenClosedFilter = onOpenClosedFilterChange ?? (() => undefined);
  const { today, tabCounts, filteredTasks, selectedTask } = useChatTaskList({
    tasks,
    listSearch,
    openClosedFilter,
    selectedTaskId,
    onSelectTask,
    isMobile,
  });
  const detail = {
    selectedTask,
    onSelectTask,
    onDelete: props.onDelete,
    onMoveToBacklog: props.onMoveToBacklog,
  };

  return (
    <div
      className={cn(
        "flex h-full min-h-0 max-h-full overflow-hidden bg-card w-full",
        isMobile
          ? "border-0 rounded-none"
          : "border rounded-2xl shadow-elevation-1",
      )}
      dir="rtl"
    >
      <div
        className={cn(
          "flex flex-col bg-card overflow-hidden min-h-0",
          isMobile
            ? "w-full flex-1"
            : "w-[28%] min-w-[260px] max-w-[28%] border-s",
        )}
        dir="rtl"
      >
        <ChatListHeader
          {...props}
          isMobile={isMobile}
          hideListSearch={props.hideListSearch ?? false}
          listSearch={listSearch}
          setListSearch={setListSearch}
          openClosedFilter={openClosedFilter}
          setOpenClosedFilter={setOpenClosedFilter}
          tabCounts={tabCounts}
          showAllRecurring={props.showAllRecurring ?? false}
        />
        <ChatTaskList
          tasks={filteredTasks}
          selectedTaskId={selectedTaskId}
          today={today}
          isLoading={props.isLoading}
          onSelectTask={onSelectTask}
          onToggleComplete={props.onToggleComplete}
        />
      </div>

      {!isMobile && (
        <ChatDetailPanel {...detail} filteredTasks={filteredTasks} />
      )}

      {isMobile && <ChatDetailDialog {...detail} />}
    </div>
  );
}
