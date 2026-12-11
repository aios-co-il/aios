import { useState } from "react";
import { startOfDay } from "date-fns";

import type { Task } from "../taskTypes";
import type { CalendarEvent } from "./boardTypes";
import { useTasksViewMode } from "./viewMode";

/** The board's own UI state: date, view, selection and open dialogs. */
export function useBoardUiState() {
  // Start from today instead of week start
  const [currentDate, setCurrentDate] = useState(() => startOfDay(new Date()));
  const [viewMode, setViewMode] = useTasksViewMode();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [chatListSearch, setChatListSearch] = useState("");
  const [filtersDialogOpen, setFiltersDialogOpen] = useState(false);
  const [filtersIncludeToolbar, setFiltersIncludeToolbar] = useState(false);
  const [selectedCalendarEvent, setSelectedCalendarEvent] =
    useState<CalendarEvent | null>(null);
  const [calendarEventDialogOpen, setCalendarEventDialogOpen] = useState(false);
  const [quickAddSlot, setQuickAddSlot] = useState<{
    date: Date;
    time: string;
  } | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState("");
  // Mobile: full task list by default; calendar opens only via the calendar icon.
  const [mobileCalendarOpen, setMobileCalendarOpen] = useState(false);

  return {
    currentDate,
    setCurrentDate,
    viewMode,
    setViewMode,
    selectedTask,
    setSelectedTask,
    dialogOpen,
    setDialogOpen,
    activeTaskId,
    setActiveTaskId,
    chatListSearch,
    setChatListSearch,
    filtersDialogOpen,
    setFiltersDialogOpen,
    filtersIncludeToolbar,
    setFiltersIncludeToolbar,
    selectedCalendarEvent,
    setSelectedCalendarEvent,
    calendarEventDialogOpen,
    setCalendarEventDialogOpen,
    quickAddSlot,
    setQuickAddSlot,
    quickAddTitle,
    setQuickAddTitle,
    mobileCalendarOpen,
    setMobileCalendarOpen,
  };
}
