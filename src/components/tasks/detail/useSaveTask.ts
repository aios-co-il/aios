import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { syncTaskCalendarEvent } from "@/lib/calendarApi";

import { buildTaskSavePayload, formDates } from "./taskDetailPayloads";
import { requireTask, type TaskDetailTask } from "./taskDetailModel";
import type { TaskDetailForm } from "./useTaskDetailForm";

interface SaveTaskContext {
  task: TaskDetailTask | null;
  form: TaskDetailForm;
  tenantId: string | null | undefined;
  userCampaignerId: string | null | undefined;
  /** Runs after a successful save (the dialog closes itself). */
  onSaved: () => void;
}

/** Saves the form to the task, then moves its calendar event. */
export function useSaveTask({
  task,
  form,
  tenantId,
  userCampaignerId,
  onSaved,
}: SaveTaskContext) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (
        form.selfReminderEnabled &&
        form.assignedCampaignerId === userCampaignerId &&
        !form.selfReminderAt
      ) {
        throw new Error("יש לבחור תאריך ושעה לתזכורת");
      }
      const updatePayload = buildTaskSavePayload(
        form,
        Boolean(task?.recurrence_frequency),
        userCampaignerId,
      );
      const taskId = requireTask(task).id;
      const { error } = await supabase
        .from("tasks")
        .update(updatePayload as TablesUpdate<"tasks">)
        .eq("id", taskId);
      if (error) {
        throw error;
      }
      if (tenantId) {
        await syncSavedTaskCalendar(taskId, tenantId, form);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["client-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["campaigner-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["lead-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["calendar-events-weekly"] });
      toast.success("המשימה עודכנה");
      onSaved();
    },
    onError: (error: Error) => {
      toast.error(`שגיאה בעדכון המשימה: ${error.message}`);
    },
  });
}

/** Creates, moves or removes the task's calendar event; a failure only warns. */
async function syncSavedTaskCalendar(
  taskId: string,
  tenantId: string,
  form: TaskDetailForm,
) {
  const { nextDueDate, nextDueTime } = formDates(form);
  const { googleCalendarEventId } = form;
  try {
    const eventId = await syncTaskCalendarEvent({
      tenantId,
      title: form.title,
      dueDate: nextDueDate,
      dueTime: nextDueTime,
      durationMinutes: form.durationMinutes,
      existingEventId: googleCalendarEventId,
    });
    if ((eventId ?? null) !== (googleCalendarEventId ?? null)) {
      await supabase
        .from("tasks")
        .update({ google_calendar_event_id: eventId })
        .eq("id", taskId);
    }
  } catch (calendarError) {
    console.warn("לא הצלחנו לעדכן ביומן גוגל:", calendarError);
  }
}
