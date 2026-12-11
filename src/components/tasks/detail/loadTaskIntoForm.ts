import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { coerceHumanTaskStatus } from "@/lib/taskStatus";
import type { RecurrenceFrequency } from "@/lib/taskRecurrence";

import type { TaskAttachment } from "../NotesWithAttachments";

import {
  normalizeDuration,
  parseOptionalDate,
  type TaskDetailTask,
} from "./taskDetailModel";
import type { TaskDetailForm } from "./useTaskDetailForm";

/** The fresh row, or the task passed in; both carry these fields. */
type TaskRow = Omit<TaskDetailTask, "recurrence_frequency"> & {
  recurrence_frequency?: string | null;
  attachments?: unknown;
};

/**
 * Fills the form from a fresh read of the task (the row passed in when the
 * read returns nothing), and looks up the creator's name when it is missing.
 */
export async function loadTaskIntoForm(
  task: TaskDetailTask,
  form: TaskDetailForm,
) {
  // Refetch fresh task data from DB to ensure we have latest
  const { data: freshTask } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", task.id)
    .single();
  const t: TaskRow = freshTask || task;
  form.setTitle(t.title);
  form.setNotes(t.notes || "");
  form.setPriority(t.priority);
  form.setStatus(coerceHumanTaskStatus(t.status));
  form.setDueDate(parseOptionalDate(t.due_date));
  form.setTargetDate(parseOptionalDate(t.target_date));
  form.setDueTime(t.due_time ? (t.due_time as string).substring(0, 5) : null);
  form.setRecurrence({
    frequency: (t.recurrence_frequency as RecurrenceFrequency | null) || null,
    weekday: t.recurrence_weekday ?? null,
    monthday: t.recurrence_monthday ?? null,
    time: t.due_time ? String(t.due_time).substring(0, 5) : null,
  });
  form.setClientId(t.client_id || "");
  form.setLeadId(t.lead_id || "");
  form.setDurationMinutes(
    normalizeDuration(
      Number((t as { duration_minutes?: number }).duration_minutes) || 30,
    ),
  );
  form.setAssignedCampaignerId(t.campaigner_id || "");
  form.setSelfReminderEnabled(Boolean(t.self_reminder_at));
  const reminderAt = parseOptionalDate(t.self_reminder_at);
  form.setSelfReminderAt(
    reminderAt ? format(reminderAt, "yyyy-MM-dd'T'HH:mm") : "",
  );
  form.setAttachments(
    Array.isArray(t.attachments)
      ? (t.attachments as Array<TaskAttachment>)
      : [],
  );
  form.setGoogleCalendarEventId(t.google_calendar_event_id || null);
  form.setCreatorName(await resolveCreatorName(t));
  form.setClientSearch("");
  form.setCampaignerSearch("");
  form.setLeadSearch("");
}

/** The creator's name from the row, else from their profile. */
async function resolveCreatorName(t: {
  creator_name?: string | null;
  created_by?: string | null;
}): Promise<string> {
  const knownCreatorName = t.creator_name || "";
  if (knownCreatorName) {
    return knownCreatorName;
  }
  if (!t.created_by) {
    return "";
  }
  const { data: creator } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", t.created_by)
    .maybeSingle();
  return creator?.full_name || "";
}
