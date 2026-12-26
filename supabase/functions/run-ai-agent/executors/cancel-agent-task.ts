import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolInputObjectSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { CancelAgentTaskArgs } from "./task-mutations.ts";

export type CancelAgentTaskResult =
  | {
      success: true;
      cancelled_id: string;
      title: string;
      /** A recurring task's run that had already started: it still finishes. */
      run_in_progress: boolean;
    }
  | { error: string };

/**
 * Switches off a reminder or scheduled task its caller asked for. The row stays, disabled, so the
 * dispatcher skips it (dispatch-agent-tasks) and list_my_agent_tasks can still show it.
 */
export async function executeCancelAgentTask(
  args: CancelAgentTaskArgs,
  context: ToolExecutionContext,
): Promise<CancelAgentTaskResult> {
  const input = cancelAgentTaskInputSchema.parse(args);
  const { supabase, tenantId, actorUserId } = context;

  if (!actorUserId) {
    return { error: "לא זוהה המשתמש שמבקש, ולכן המשימה לא בוטלה." };
  }

  const { data, error } = await supabase
    .from("agent_tasks")
    .update({ enabled: false })
    .eq("id", input.agent_task_id)
    .eq("tenant_id", tenantId)
    .eq("created_by", actorUserId)
    .eq("enabled", true)
    // A recurring task goes back to "completed" between runs; a one-time task that ran is over.
    .or("status.eq.pending,schedule_type.eq.recurring")
    .select("id, title, status")
    .maybeSingle();
  if (error) {
    throw error;
  }

  return data
    ? {
        success: true,
        cancelled_id: data.id,
        title: data.title,
        run_in_progress: data.status === "running",
      }
    : {
        error:
          "לא בוטלה משימה: היא לא קיימת, כבר רצה או בוטלה, או שמשתמש אחר ביקש אותה.",
      };
}

/** Fields consumed by cancelAgentTask; parse once before executing the tool. */
const cancelAgentTaskInputSchema = toolInputObjectSchema.pipe(
  z.object({
    agent_task_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "agent_task_id is required" }).uuid(),
    ),
  }),
);
