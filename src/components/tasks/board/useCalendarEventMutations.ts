import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { requireTenantId } from "@/lib/requireTenantId";
import { markLinkedTaskDoneForCalendarEvent } from "@/lib/taskCalendarSync";

export interface CalendarEventChange {
  eventId: string;
  summary?: string;
  description?: string;
  start: string;
  end: string;
}

/**
 * Syncing tasks to the calendar, and editing or deleting a calendar event
 * from the board. `onEventDone` closes the event dialog.
 */
export function useCalendarEventMutations(
  tenantId: string | null | undefined,
  onEventDone: () => void,
) {
  const queryClient = useQueryClient();

  const syncToCalendar = useMutation({
    mutationFn: async () => {
      const { syncTasksToCalendar } = await import("@/lib/calendarApi");
      return await syncTasksToCalendar({ tenantId: requireTenantId(tenantId) });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["calendar-events", tenantId],
      });
      if (data.synced === 0) {
        toast.info(data.message || "סנכרון משימות אינו נתמך כרגע.");
        return;
      }
      toast.success(`סונכרנו ${data.synced} משימות ליומן גוגל`);
      if (data.failed > 0) {
        toast.warning(`${data.failed} משימות נכשלו בסנכרון`);
      }
    },
    onError: (error) => {
      console.error("[syncToCalendar] failed", error);
      toast.error("שגיאה בסנכרון ליומן גוגל");
    },
  });

  const updateCalendarEvent = useMutation({
    mutationFn: async ({
      eventId,
      summary,
      description,
      start,
      end,
    }: CalendarEventChange) => {
      const { updateCalendarEvent } = await import("@/lib/calendarApi");
      return await updateCalendarEvent(
        { eventId, summary, description, start, end },
        { tenantId: requireTenantId(tenantId) },
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly", tenantId],
      });
      toast.success("האירוע עודכן בהצלחה");
      onEventDone();
    },
    onError: () => {
      toast.error("שגיאה בעדכון האירוע");
    },
  });

  const deleteCalendarEvent = useMutation({
    mutationFn: async (eventId: string) => {
      await markLinkedTaskDoneForCalendarEvent(eventId);
      const { deleteCalendarEvent } = await import("@/lib/calendarApi");
      return await deleteCalendarEvent(eventId, {
        tenantId: requireTenantId(tenantId),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", tenantId] });
      queryClient.invalidateQueries({
        queryKey: ["calendar-events-weekly", tenantId],
      });
      toast.success("האירוע נמחק בהצלחה");
      onEventDone();
    },
    onError: () => {
      toast.error("שגיאה במחיקת האירוע");
    },
  });

  return { syncToCalendar, updateCalendarEvent, deleteCalendarEvent };
}
