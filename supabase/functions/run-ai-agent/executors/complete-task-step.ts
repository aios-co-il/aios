import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { requireUpdateEntityScope } from "../database-contracts.ts";
import { completeAccessibleTask } from "../complete-task.ts";
import type { CompleteTaskStepArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Preserves the existing complete_task_step executor and side-effect order. */
export async function executeCompleteTaskStep(
  args: CompleteTaskStepArgs,
  context: ToolExecutionContext,
) {
  const input = completeTaskStepInputSchema.parse(args);

  const { supabase, userId, accessibleTenantIds } = context;

  // Add agent_action update
  if (userId == null) {
    throw new Error("task_updates.user_id is required");
  }
  await requireUpdateEntityScope(
    supabase,
    "tasks",
    input.task_id,
    accessibleTenantIds,
  );
  const { error: updateError } = await supabase.from("task_updates").insert({
    task_id: input.task_id,
    user_id: userId,
    content: input.step_description,
    update_type: "agent_action",
  });
  if (updateError) {
    throw updateError;
  }
  // Optionally mark as complete
  if (args.mark_complete) {
    await completeAccessibleTask(supabase, input.task_id, accessibleTenantIds);
  }
  return {
    success: true,
    task_id: input.task_id,
    completed: !!args.mark_complete,
  };
}

/** Fields consumed by completeTaskStep; parse once before executing the tool. */
const completeTaskStepInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
    step_description: optionalToolTextSchema.pipe(
      z.string({ required_error: "step_description is required" }),
    ),
  }),
);
