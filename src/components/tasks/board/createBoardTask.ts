import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import {
  collectTaskAssigneeIds,
  shouldFanOutRecurringTasks,
} from "@/lib/recurringTaskAssignees";

import {
  buildTaskInsert,
  type NewBoardTask,
  type TaskInsertContext,
} from "./buildTaskInsert";

export type CreatedBoardTask =
  | { id: string }
  | { fanOutCount: number; newTask: { id: string } | null }
  | null;

/**
 * Inserts a board task. A recurring task with several assignees becomes one
 * task per assignee; otherwise collaborators are added, and a dated, timed
 * task also gets a calendar event.
 */
export async function createBoardTask(
  task: NewBoardTask,
  context: TaskInsertContext,
): Promise<CreatedBoardTask> {
  const { assignedCampaignerId } = context;
  // Validate date is a valid Date object
  const validDate =
    task.date instanceof Date && !isNaN(task.date.getTime()) ? task.date : null;
  const insertData = buildTaskInsert(task, context, validDate);
  const assigneeIds = collectTaskAssigneeIds(
    assignedCampaignerId,
    task.collaboratorIds,
  );
  const fanOut = shouldFanOutRecurringTasks(
    task.recurrenceFrequency,
    assigneeIds,
  );

  if (fanOut) {
    const payloads = assigneeIds.map((campaignerId) => ({
      ...insertData,
      campaigner_id: campaignerId,
      sales_person_id: null,
    }));
    const { data: createdTasks, error } = await supabase
      .from("tasks")
      .insert(payloads)
      .select("id");
    if (error) {
      throw error;
    }
    return {
      fanOutCount: assigneeIds.length,
      newTask: createdTasks?.[0] ?? null,
    };
  }

  const { data: newTask, error } = await supabase
    .from("tasks")
    .insert(insertData)
    .select()
    .single();
  if (error) {
    throw error;
  }
  await addCollaborators(newTask.id, task.collaboratorIds, context);
  if (validDate && task.time && newTask) {
    await addTaskCalendarEvent(
      newTask.id,
      task.title,
      validDate,
      task.time,
      context.tenantId,
    );
  }
  return newTask;
}

/** Adds the task's collaborators, other than its assignee. */
async function addCollaborators(
  taskId: string,
  collaboratorIds: Array<string> | undefined,
  context: TaskInsertContext,
) {
  const uniqueCollaborators = Array.from(
    new Set(
      (collaboratorIds || []).filter(
        (id) => id && id !== context.assignedCampaignerId,
      ),
    ),
  );
  if (uniqueCollaborators.length === 0) {
    return;
  }
  const { error: collabError } = await supabase
    .from("task_collaborators")
    .insert(
      uniqueCollaborators.map((campaignerCollaboratorId) => ({
        task_id: taskId,
        campaigner_id: campaignerCollaboratorId,
        tenant_id: context.tenantId,
        added_by: context.boardUserId,
      })),
    );
  if (collabError) {
    throw collabError;
  }
}

/**
 * Creates a 30-minute calendar event for a dated, timed task and stores its
 * id on the task for later syncs. A calendar failure keeps the task.
 */
async function addTaskCalendarEvent(
  taskId: string,
  title: string,
  date: Date,
  time: string,
  tenantId: string,
) {
  try {
    const startDateTime = new Date(`${format(date, "yyyy-MM-dd")}T${time}:00`);
    const endDateTime = new Date(startDateTime.getTime() + 30 * 60000); // 30 דקות

    const { addCalendarEvent } = await import("@/lib/calendarApi");
    const calendarResult = await addCalendarEvent(
      {
        summary: title,
        description: `משימה ממערכת Marketing Captain`,
        start: startDateTime.toISOString(),
        end: endDateTime.toISOString(),
      },
      { tenantId },
    );

    // שמור את ה-eventId במשימה לסנכרון עתידי
    if (calendarResult?.eventId) {
      await supabase
        .from("tasks")
        .update({ google_calendar_event_id: calendarResult.eventId })
        .eq("id", taskId);
    }
  } catch (calendarError) {
    console.warn("לא הצלחנו ליצור אירוע ביומן גוגל:", calendarError);
    // לא נזרוק שגיאה - המשימה כבר נוספה
  }
}
