import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

import type { Task } from "../taskTypes";

export interface DueDateChange {
  taskId: string;
  newDate: string | null;
  newTime?: string | null;
  title?: string;
  googleCalendarEventId?: string | null;
  durationMinutes?: number | null;
}

/** Moving, resizing and reordering tasks on the board. */
export function useTaskScheduleMutations(
  tenantId: string | null | undefined,
  setLocalTasks: Dispatch<SetStateAction<Array<Task>>>,
) {
  const queryClient = useQueryClient();

  // Drag & drop, with a two-way sync to the calendar.
  const updateDueDate = useMutation({
    mutationFn: (change: DueDateChange) =>
      saveTaskDueDate(requireTenantId(tenantId), change),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["calendar-events", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly", tenantId],
      });
      toast.success("תאריך המשימה עודכן");
    },
    onError: (error: Error) => {
      toast.error(`שגיאה בעדכון התאריך: ${error.message}`);
    },
  });

  // Reordering within a day.
  const updateSortOrder = useMutation({
    mutationFn: async (updates: Array<{ id: string; sort_order: number }>) => {
      for (const update of updates) {
        const { error } = await supabase
          .from("tasks")
          .update({ sort_order: update.sort_order })
          .eq("id", update.id);
        if (error) {
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
    },
    onError: () => {
      toast.error("שגיאה בעדכון סדר המשימות");
    },
  });

  // Resizing a task on the grid.
  const updateDuration = useMutation({
    mutationFn: async ({
      taskId,
      duration,
    }: {
      taskId: string;
      duration: number;
    }) => {
      const { error } = await supabase
        .from("tasks")
        .update({ duration_minutes: duration })
        .eq("id", taskId);
      if (error) {
        throw error;
      }
      return { taskId, duration };
    },
    onSuccess: ({ taskId, duration }) => {
      // Optimistic update for immediate UI feedback
      setLocalTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, duration_minutes: duration } : t,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      toast.success("משך המשימה עודכן");
    },
    onError: () => {
      toast.error("שגיאה בעדכון משך המשימה");
    },
  });

  return { updateDueDate, updateSortOrder, updateDuration };
}

/** Saves the new date and time, then moves the task's calendar event. */
async function saveTaskDueDate(tenantId: string, change: DueDateChange) {
  const { taskId, newDate, newTime, googleCalendarEventId } = change;
  const updateData: {
    due_date: string | null;
    due_time?: string | null;
    google_calendar_event_id?: string | null;
  } = { due_date: newDate };
  if (newTime !== undefined) {
    updateData.due_time = newTime;
  }
  const { error } = await supabase
    .from("tasks")
    .update(updateData)
    .eq("id", taskId);
  if (error) {
    throw error;
  }

  try {
    const { syncTaskCalendarEvent } = await import("@/lib/calendarApi");
    const eventId = await syncTaskCalendarEvent({
      tenantId,
      title: change.title || "משימה",
      dueDate: newDate,
      dueTime: newTime ?? null,
      durationMinutes: change.durationMinutes || 30,
      existingEventId: googleCalendarEventId,
    });
    const calendarChanged =
      (eventId ?? null) !== (googleCalendarEventId ?? null);
    if (calendarChanged) {
      await supabase
        .from("tasks")
        .update({ google_calendar_event_id: eventId })
        .eq("id", taskId);
    }
  } catch (calendarError) {
    console.warn("לא הצלחנו לעדכן ביומן גוגל:", calendarError);
  }
}
