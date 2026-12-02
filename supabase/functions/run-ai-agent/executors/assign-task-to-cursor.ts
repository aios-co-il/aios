import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { requireUpdateEntityScope } from "../database-contracts.ts";
import type { TablesUpdate } from "../../_shared/database.types.ts";

import type { ToolExecutionContext } from "../tool-context.ts";
import { errorMessage } from "../error-message.ts";

type AssignTaskToCursorArgs = { task_id: string; notes?: string };

/** Preserves the existing assign_task_to_cursor executor and side-effect order. */
export async function executeAssignTaskToCursor(
  args: AssignTaskToCursorArgs,
  context: ToolExecutionContext,
) {
  const input = assignTaskToCursorInputSchema.parse(args);

  const { supabase, tenantId, userId, accessibleTenantIds } = context;

  const patch: TablesUpdate<"tasks"> = {
    assigned_agent: "Cursor",
    status: "open",
  };
  if (args.notes) {
    patch.notes = String(args.notes);
  }
  if (userId !== null) {
    await requireUpdateEntityScope(
      supabase,
      "tasks",
      input.task_id,
      accessibleTenantIds,
    );
  }

  const { data, error } = await supabase
    .from("tasks")
    .update(patch)
    .eq("id", input.task_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, title, status, assigned_agent")
    .single();
  if (error) {
    throw error;
  }
  let activityError: string | undefined;
  if (userId !== null) {
    const { error: updateError } = await supabase.from("task_updates").insert({
      task_id: input.task_id,
      user_id: userId,
      content: "המשימה הוקצתה ל-Cursor — תור dispatch אוטומטי",
      update_type: "agent_action",
    });
    if (updateError) {
      activityError = errorMessage(updateError);
      console.warn(
        "[assign_task_to_cursor] assignment saved but activity failed:",
        activityError,
      );
    }
  }
  let dispatched: unknown = null;
  try {
    const {
      data: result,
      error,
      response,
    } = await supabase.functions.invoke<unknown>("dispatch-cursor-tasks", {
      body: { tenant_id: tenantId },
    });
    // Preserve the original JSON payload even for non-2xx dispatch responses.
    if (error) {
      if (!response) {
        throw error;
      }
      dispatched = await response.json();
    } else {
      const contentType = response?.headers
        .get("Content-Type")
        ?.split(";")[0]
        .trim();
      dispatched =
        contentType !== "application/json" && typeof result === "string"
          ? JSON.parse(result)
          : result;
    }
  } catch (e) {
    console.warn("[assign_task_to_cursor] dispatch failed:", errorMessage(e));
  }
  return {
    success: true,
    task: data,
    dispatch: dispatched,
    ...(activityError && { activity_error: activityError }),
  };
}

/** Fields consumed by assignTaskToCursor; parse once before executing the tool. */
const assignTaskToCursorInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
  }),
);
