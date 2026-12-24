import {
  findDuplicateGoals,
  getGoalExecutionReport,
} from "../../_shared/goal-execution.ts";
import type { GoalExecutionContext } from "../context.ts";
import { json } from "../respond.ts";

/** Lists execution-mode goals for the tenant. */
export async function handleList(ctx: GoalExecutionContext): Promise<Response> {
  const { supabase, tenantId, body } = ctx;
  let q = supabase
    .from("goals")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("execution_mode", true)
    .order("updated_at", { ascending: false });
  if (body.status) {
    q = q.eq("status", body.status);
  }
  const { data, error } = await q.limit(
    Math.min(Number(body.limit) || 50, 100),
  );
  if (error) {
    throw error;
  }
  return json({ goals: data || [] });
}

/** Returns one goal's execution report and recent events. */
export async function handleGet(ctx: GoalExecutionContext): Promise<Response> {
  const { supabase, tenantId, body } = ctx;
  const id = String(body.id || "");
  const report = await getGoalExecutionReport(supabase, tenantId, id);
  const { data: events } = await supabase
    .from("goal_events")
    .select("*")
    .eq("goal_id", id)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(40);
  return json({ ...report, events: events || [] });
}

/** Finds goals with a similar title in the tenant. */
export async function handleFindDuplicates(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, body } = ctx;
  const title = String(body.title || "").trim();
  if (!title) {
    return json({ duplicates: [] });
  }
  const duplicates = await findDuplicateGoals(supabase, tenantId, title);
  return json({
    duplicates: duplicates.map((d) => ({
      id: d.goal.id,
      title: d.goal.title,
      status: d.goal.status,
      score: d.score,
    })),
  });
}

/** Builds a time-bounded execution report. */
export async function handleReport(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, body } = ctx;
  const report = await getGoalExecutionReport(
    supabase,
    tenantId,
    String(body.id),
    Number(body.since_hours) || 24,
  );
  return json({ report });
}

/** Returns autonomous goal status via the execution report. */
export async function handleAutonomousStatus(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, body } = ctx;
  const id = String(body.id || body.goal_id || "");
  if (!id) {
    return json({ error: "id required" }, 400);
  }
  const report = await getGoalExecutionReport(supabase, tenantId, id);
  return json(report);
}
