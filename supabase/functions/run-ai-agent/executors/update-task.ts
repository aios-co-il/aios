import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  nullableToolTextSchema,
  optionalToolNumberSchema,
} from "../tool-input-schemas.ts";
import type { UpdateTaskArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessEntityClient } from "../../_shared/auth-helpers.ts";
import type { TablesUpdate } from "../../_shared/database.types.ts";
import { mapHumanTaskStatus } from "./task-status.ts";
import { tryCreateCalendarEventForTask } from "./task-calendar.ts";

/** Preserves the existing update_task executor and side-effect order. */
export async function executeUpdateTask(
  args: UpdateTaskArgs,
  context: ToolExecutionContext,
) {
  const input = updateTaskInputSchema.parse(args);

  const { supabase, accessibleTenantIds, callerScope } = context;

  await assertCallerCanAccessEntityClient(
    supabase,
    "tasks",
    input.task_id ?? "",
    callerScope,
  );
  const { data: before, error: beforeError } = await supabase
    .from("tasks")
    .select(
      "id, title, due_date, due_time, duration_minutes, campaigner_id, google_calendar_event_id",
    )
    .eq("id", input.task_id)
    .in("tenant_id", accessibleTenantIds)
    .maybeSingle();
  if (beforeError) {
    throw beforeError;
  }
  const updates: TablesUpdate<"tasks"> = {};
  if (input.title) {
    updates.title = input.title;
  }
  if (input.due_date !== undefined) {
    updates.due_date = input.due_date;
  }
  if (input.due_time !== undefined) {
    updates.due_time = input.due_time;
  }
  if (input.priority !== undefined) {
    updates.priority = input.priority;
  }
  if (input.notes !== undefined) {
    updates.notes = input.notes;
  }
  if (input.client_id !== undefined) {
    updates.client_id = input.client_id;
    // Keep the agency stamp on the client the task now belongs to.
    if (input.client_id) {
      const { data: movedClient, error: movedClientError } = await supabase
        .from("clients")
        .select("agency_id")
        .eq("id", input.client_id)
        .maybeSingle();
      if (movedClientError) {
        throw movedClientError;
      }
      if (movedClient?.agency_id) {
        updates.agency_id = movedClient.agency_id;
      }
    }
  }
  if (input.lead_id !== undefined) {
    updates.lead_id = input.lead_id;
  }
  if (input.campaigner_id !== undefined) {
    updates.campaigner_id = input.campaigner_id;
  }
  if (input.duration_minutes !== undefined) {
    updates.duration_minutes = input.duration_minutes;
  }
  if (input.status) {
    updates.status = mapHumanTaskStatus(input.status);
  }
  const { data, error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", input.task_id)
    .in("tenant_id", accessibleTenantIds)
    .select(
      "id, title, status, due_date, due_time, campaigner_id, google_calendar_event_id, duration_minutes",
    )
    .single();
  if (error) {
    throw error;
  }

  // Sync Google Calendar when schedule fields change
  const dateChanged =
    input.due_date !== undefined || input.due_time !== undefined;
  if (dateChanged && data) {
    const dueDate = data.due_date;
    const dueTime = data.due_time;
    const campaignerId = data.campaigner_id;
    if (dueDate && dueTime && campaignerId && !data.google_calendar_event_id) {
      tryCreateCalendarEventForTask(
        supabase,
        data.id,
        data.title,
        dueDate,
        dueTime,
        data.duration_minutes,
        campaignerId,
      ).catch(() => {});
    } else if (
      dueDate &&
      dueTime &&
      data.google_calendar_event_id &&
      campaignerId
    ) {
      // Best-effort PATCH of existing calendar event via helper path (recreate if patch unavailable)
      try {
        await tryCreateCalendarEventForTask(
          supabase,
          data.id,
          input.title || data.title || before?.title || "משימה",
          dueDate,
          dueTime,
          data.duration_minutes,
          campaignerId,
        );
      } catch {
        /* non-fatal */
      }
    }
  }
  return data;
}

/** Fields consumed by updateTask; parse once before executing the tool. */
const updateTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
    title: optionalToolTextSchema,
    due_date: nullableToolTextSchema,
    due_time: nullableToolTextSchema,
    priority: optionalToolNumberSchema,
    notes: nullableToolTextSchema,
    client_id: nullableToolTextSchema,
    lead_id: nullableToolTextSchema,
    campaigner_id: nullableToolTextSchema,
    duration_minutes: optionalToolNumberSchema.nullable(),
    status: optionalToolTextSchema,
  }),
);
