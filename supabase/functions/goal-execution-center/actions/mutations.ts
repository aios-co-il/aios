import {
  addGoalBlocker,
  addGoalMilestone,
  linkTaskToGoal,
  logGoalEvent,
} from "../../_shared/goal-execution.ts";
import type { GoalExecutionContext } from "../context.ts";
import { json } from "../respond.ts";

/** Patches goal fields and logs an updated event. */
export async function handleUpdate(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const id = String(body.id || "");
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  for (const key of [
    "title",
    "description",
    "status",
    "priority",
    "due_date",
    "next_action",
    "completion_criteria",
    "progress_percent",
  ]) {
    if (body[key] !== undefined) {
      patch[key] = body[key];
    }
  }
  const { data, error } = await supabase
    .from("goals")
    .update(patch)
    .eq("id", id)
    .eq("tenant_id", tenantId)
    .select("*")
    .single();
  if (error) {
    throw error;
  }
  await logGoalEvent(supabase, {
    goalId: id,
    tenantId,
    eventType: "updated",
    actorUserId: userId,
    detail: patch,
  });
  return json({ goal: data });
}

/** Adds a milestone to a goal. */
export async function handleAddMilestone(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const milestone = await addGoalMilestone(supabase, {
    tenantId,
    goalId: String(body.goal_id),
    title: String(body.title),
    description: body.description,
    dueDate: body.due_date,
    sortOrder: body.sort_order,
    actorUserId: userId,
  });
  return json({ milestone });
}

/** Adds a blocker to a goal. */
export async function handleAddBlocker(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const blocker = await addGoalBlocker(supabase, {
    tenantId,
    goalId: String(body.goal_id),
    title: String(body.title),
    description: body.description,
    actorUserId: userId,
  });
  return json({ blocker });
}

/** Marks a blocker resolved and logs the event. */
export async function handleResolveBlocker(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const blockerId = String(body.blocker_id || "");
  const { data, error } = await supabase
    .from("goal_blockers")
    .update({
      status: "resolved",
      resolved_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", blockerId)
    .eq("tenant_id", tenantId)
    .select("*")
    .single();
  if (error) {
    throw error;
  }
  await logGoalEvent(supabase, {
    goalId: data.goal_id,
    tenantId,
    eventType: "blocker_resolved",
    actorUserId: userId,
    detail: { blocker_id: blockerId },
  });
  return json({ blocker: data });
}

/** Links a CRM task to a goal. */
export async function handleLinkTask(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const task = await linkTaskToGoal(supabase, {
    tenantId,
    goalId: String(body.goal_id),
    taskId: String(body.task_id),
    actorUserId: userId,
  });
  return json({ task });
}
