import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { json } from "./respond.ts";
import type { TaskPayload } from "./task-payload.ts";
import { postAutomationTrigger } from "./trigger-automation.ts";
import { updateFields } from "./update-fields.ts";
import { resolveUpdateTenant } from "./update-tenant.ts";

/** action "update": patch the task inside its tenant, then fire task_status_changed. */
export async function updateTask(
  supabase: SupabaseClient,
  payload: TaskPayload,
): Promise<Response> {
  if (!payload.task_id) {
    return json(
      {
        success: false,
        error: "Missing required field for update: task_id",
      },
      400,
    );
  }

  const updateTenantId = await resolveUpdateTenant(supabase, payload);
  if (updateTenantId instanceof Response) {
    return updateTenantId;
  }

  const updateData = updateFields(payload);
  if (Object.keys(updateData).length === 0) {
    return json({ success: false, error: "No fields to update provided" }, 400);
  }

  const { data: updatedTask, error: updateError } = await supabase
    .from("tasks")
    .update(updateData)
    .eq("id", payload.task_id)
    .eq("tenant_id", updateTenantId)
    .select()
    .single();

  if (updateError) {
    console.error("❌ Error updating task:", updateError);
    return json(
      {
        success: false,
        error: "Failed to update task",
        details: updateError.message,
        code: updateError.code,
      },
      500,
    );
  }

  if (payload.status && updatedTask.tenant_id) {
    await triggerStatusChanged(updatedTask);
  }

  return json(
    {
      success: true,
      task_id: updatedTask.id,
      message: "Task updated successfully",
      updated_fields: Object.keys(updateData),
    },
    200,
  );
}

// deno-lint-ignore no-explicit-any
async function triggerStatusChanged(updatedTask: any): Promise<void> {
  try {
    const automationResponse = await postAutomationTrigger(
      "task_status_changed",
      {
        id: updatedTask.id,
        task_id: updatedTask.id,
        title: updatedTask.title,
        status: updatedTask.status,
        previous_status: "unknown", // We don't track previous status
        campaigner_id: updatedTask.campaigner_id,
        client_id: updatedTask.client_id,
        lead_id: updatedTask.lead_id,
      },
      updatedTask.tenant_id,
    );

    if (!automationResponse.ok) {
      console.error(
        "⚠️ Failed to trigger automation:",
        await automationResponse.text(),
      );
    }
  } catch (automationError) {
    console.error("⚠️ Error triggering automation:", automationError);
  }
}
