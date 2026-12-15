import { useEffect, useState } from "react";

export type ViewMode = "chat" | "daily" | "weekly" | "monthly";

const TASKS_VIEW_MODE_KEY = "aios-tasks-view-mode";

/** Keeps the board's view mode in state and remembers it in localStorage. */
export function useTasksViewMode() {
  const [viewMode, setViewMode] = useState<ViewMode>(readTasksViewMode);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

  return [viewMode, setViewMode] as const;
}

/** Reads the saved view mode; the chat view is the default. */
function readTasksViewMode(): ViewMode {
  try {
    const saved = localStorage.getItem(TASKS_VIEW_MODE_KEY);
    if (
      saved === "chat" ||
      saved === "daily" ||
      saved === "weekly" ||
      saved === "monthly"
    ) {
      return saved;
    }
  } catch {
    // ignore
  }
  return "chat";
}
