import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { requireUpdateEntityScope } from "../database-contracts.ts";
import type { AddTaskUpdateArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessEntityClient } from "../../_shared/auth-helpers.ts";
import { fireTaskPeerNotification } from "../../_shared/notify-task-peers.ts";

/** Preserves the existing add_task_update executor and side-effect order. */
export async function executeAddTaskUpdate(
  args: AddTaskUpdateArgs,
  context: ToolExecutionContext,
) {
  const input = addTaskUpdateInputSchema.parse(args);

  const { supabase, userId, callerScope, SUPABASE_URL } = context;

  await assertCallerCanAccessEntityClient(
    supabase,
    "tasks",
    input.task_id,
    callerScope,
  );
  await requireUpdateEntityScope(
    supabase,
    "tasks",
    input.task_id,
    context.accessibleTenantIds,
  );
  if (userId == null) {
    throw new Error("task_updates.user_id is required");
  }
  const { data, error } = await supabase
    .from("task_updates")
    .insert({
      task_id: input.task_id,
      user_id: userId,
      content: input.content,
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  void fireTaskPeerNotification({
    supabaseUrl: SUPABASE_URL,
    serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") as string,
    triggerType: "task_update_added",
    data: {
      task_id: input.task_id,
      user_id: userId,
      update_content: input.content,
    },
  });
  return { update_id: data.id };
}

/** Fields consumed by addTaskUpdate; parse once before executing the tool. */
const addTaskUpdateInputSchema = toolInputObjectSchema.pipe(
  z.object({
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
    content: optionalToolTextSchema.pipe(
      z.string({ required_error: "content is required" }),
    ),
  }),
);
