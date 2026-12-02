import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import { requireUpdateEntityScope } from "../database-contracts.ts";
import { errorMessage } from "../error-message.ts";
import type { TakeTaskArgs } from "./task-mutations.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

/** Preserves the existing take_task executor and side-effect order. */
export async function executeTakeTask(
  args: TakeTaskArgs,
  context: ToolExecutionContext,
) {
  const input = takeTaskInputSchema.parse(args);

  const { supabase, tenantId, userId, accessibleTenantIds } = context;

  const agentName = input.agent_name || "carmen";
  const isCursor = String(agentName).toLowerCase().includes("cursor");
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
    .update({
      assigned_agent: agentName,
      status: isCursor ? "open" : "in_progress",
    })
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
      content: `הסוכן ${agentName} לקח בעלות על המשימה`,
      update_type: "agent_action",
    });
    if (updateError) {
      activityError = errorMessage(updateError);
      console.warn(
        "[take_task] assignment saved but activity failed:",
        activityError,
      );
    }
  }
  if (isCursor) {
    fetch(
      `${Deno.env.get("SUPABASE_URL")}/functions/v1/dispatch-cursor-tasks`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ tenant_id: tenantId }),
      },
    ).catch((e) =>
      console.warn("[take_task] dispatch-cursor-tasks:", e?.message),
    );
  }
  return {
    success: true,
    task: data,
    ...(activityError && { activity_error: activityError }),
  };
}

/** Fields consumed by takeTask; parse once before executing the tool. */
const takeTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    agent_name: optionalToolTextSchema,
    task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "task_id is required" }),
    ),
  }),
);
