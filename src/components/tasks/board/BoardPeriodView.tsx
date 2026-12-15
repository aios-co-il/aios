import { format, isToday } from "date-fns";

import { DailyView } from "../DailyView";
import { DayColumn } from "../DayColumn";
import { MonthlyView } from "../MonthlyView";
import type { BoardViewProps } from "./boardViewProps";

/**
 * The calendar body of the current view: the day's slots, one column per
 * day in `days`, or the month.
 */
export function BoardPeriodView({
  board,
  mutations,
  actions,
  groups,
  days,
}: BoardViewProps & { days: Array<Date> }) {
  const { currentDate, viewMode } = board;
  return (
    <>
      {viewMode === "daily" && (
        <DailyView
          date={currentDate}
          tasks={groups.dailyTasks}
          onToggleComplete={actions.toggleComplete}
          onTaskClick={actions.openTask}
          onDropOnSlot={(taskId, time) => {
            mutations.updateDueDate.mutate({
              taskId,
              newDate: format(currentDate, "yyyy-MM-dd"),
              newTime: time + ":00",
            });
          }}
        />
      )}

      {viewMode === "weekly" &&
        days.map((date) => (
          <DayColumn
            key={date.toISOString()}
            date={date}
            tasks={groups.currentRangeTasks}
            onAddTask={(title, date) =>
              mutations.addTask.mutate({ title, date })
            }
            onToggleComplete={actions.toggleComplete}
            onTaskClick={actions.openTask}
            onDurationChange={(taskId, duration) =>
              mutations.updateDuration.mutate({ taskId, duration })
            }
            onCalendarEventClick={(event) => {
              board.setSelectedCalendarEvent(event);
              board.setCalendarEventDialogOpen(true);
            }}
            onSlotDoubleClick={actions.openQuickAdd}
            isLoading={board.isLoading || mutations.addTask.isPending}
            isCurrentDay={isToday(date)}
            calendarEvents={board.filteredCalendarEvents}
          />
        ))}

      {viewMode === "monthly" && (
        <MonthlyView
          currentDate={currentDate}
          tasks={groups.currentRangeTasks}
          onDayClick={actions.openDay}
          onTaskClick={actions.openTask}
        />
      )}
    </>
  );
}
