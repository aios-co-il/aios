import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { UpdateTaskStatusArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessEntityClient } from "../../_shared/auth-helpers.ts";
import { mapHumanTaskStatus } from "./task-status.ts";

/** Preserves the existing update_task_status executor and side-effect order. */
export async function executeUpdateTaskStatus(
  args: UpdateTaskStatusArgs,
  context: ToolExecutionContext,
) {
  const input = updateTaskStatusInputSchema.parse(args);

  const { supabase, accessibleTenantIds, callerScope } = context;

  await assertCallerCanAccessEntityClient(
    supabase,
    "tasks",
    input.task_id,
    callerScope,
  );
  const status = mapHumanTaskStatus(input.status ?? "");
  const { data, error } = await supabase
    .from("tasks")
    .update({ status })
    .eq("id", input.task_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, title, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** Fields consumed by updateTaskStatus; parse once before executing the tool. */
const updateTaskStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
    status: optionalToolTextSchema,
  }),
);
