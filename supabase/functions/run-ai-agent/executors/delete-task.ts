import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { DeleteTaskArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessEntityClient } from "../../_shared/auth-helpers.ts";

/** Preserves the existing delete_task executor and side-effect order. */
export async function executeDeleteTask(
  args: DeleteTaskArgs,
  context: ToolExecutionContext,
) {
  const input = deleteTaskInputSchema.parse(args);

  const { supabase, accessibleTenantIds, callerScope } = context;

  await assertCallerCanAccessEntityClient(
    supabase,
    "tasks",
    input.task_id,
    callerScope,
  );
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", input.task_id)
    .in("tenant_id", accessibleTenantIds);
  if (error) {
    throw error;
  }
  return { success: true, deleted_id: input.task_id };
}

/** Fields consumed by deleteTask; parse once before executing the tool. */
const deleteTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
  }),
);
