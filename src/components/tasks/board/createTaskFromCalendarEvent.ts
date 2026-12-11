import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { resolveBoardTaskAgency } from "@/lib/taskBoardAgency";

import type { WeeklyBoardData } from "./useWeeklyTaskBoard";

export interface CalendarEventTaskDraft {
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  durationMinutes: number;
}

/** Creates a task from a calendar event, assigned to the board's user. */
export function createTaskFromCalendarEvent(
  data: CalendarEventTaskDraft,
  board: WeeklyBoardData,
  queryClient: QueryClient,
) {
  const { tenantId } = board;
  const agencyId = resolveBoardTaskAgency(
    board.selectedAgency,
    board.firstAgencyId,
  );
  if (!tenantId || !agencyId) {
    toast.error("לא ניתן ליצור משימה כרגע");
    return;
  }

  const myCampaignerId = board.primaryCampaignerId;

  supabase
    .from("tasks")
    .insert({
      title: data.title,
      notes: data.notes || null,
      status: "open",
      priority: 5,
      tenant_id: tenantId,
      agency_id: agencyId,
      created_by: board.boardUserId,
      ...(board.isViewingAs && board.authenticatedUserId
        ? { impersonated_by: board.authenticatedUserId }
        : {}),
      campaigner_id: myCampaignerId,
      sales_person_id: myCampaignerId ? null : board.mySalesPersonId,
      due_date: data.dueDate,
      due_time: data.dueTime + ":00",
      duration_minutes: data.durationMinutes,
    })
    .select()
    .single()
    .then(({ error }) => {
      if (error) {
        toast.error("שגיאה ביצירת משימה");
        console.error("Error creating task from calendar event:", error);
        return;
      }
      queryClient.invalidateQueries({
        queryKey: ["tasks", tenantId],
      });
      toast.success("משימה נוצרה בהצלחה");
    });
}
