import {
  getAutonomousGoalStatus,
  runGoalIteration,
} from "../../_shared/autonomous-goal-engine.ts";
import { logGoalEvent } from "../../_shared/goal-execution.ts";
import type { GoalExecutionContext } from "../context.ts";
import { json } from "../respond.ts";

/** Queues manual guidance for an autonomous goal via the Cursor brain. */
export async function handleManualGuidance(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const goalId = String(body.goal_id || body.id || "");
  const guidance = String(body.guidance || body.message || "").trim();
  if (!goalId || !guidance) {
    return json({ error: "goal_id and guidance required" }, 400);
  }

  const { data: goal } = await supabase
    .from("goals")
    .select("*")
    .eq("id", goalId)
    .eq("tenant_id", tenantId)
    .eq("autonomous_mode", true)
    .maybeSingle();
  if (!goal) {
    return json({ error: "autonomous goal not found" }, 404);
  }

  await logGoalEvent(supabase, {
    goalId,
    tenantId,
    eventType: "manual_guidance",
    actorUserId: userId,
    detail: { guidance: guidance.slice(0, 2000) },
  });

  const { loadGoalState, buildContextPackage } =
    await import("../../_shared/autonomous-goal-engine.ts");
  const { queueBrainRequest } =
    await import("../../_shared/goal-cursor-brain.ts");
  const { buildManualGuidanceBrainPrompt } =
    await import("../../_shared/goal-brain-apply.ts");

  const state = await loadGoalState(supabase, tenantId, goalId);
  const ctxPkg = state ? buildContextPackage(state) : { goal_id: goalId };
  const queued = await queueBrainRequest(supabase, {
    tenantId,
    goalId,
    requestType: "manual_guidance",
    prompt: buildManualGuidanceBrainPrompt({ guidance, ctx: ctxPkg }),
  });

  const reasonMessages: Record<string, string> = {
    no_cursor_direct_session:
      "לא נמצא Cursor Direct לטננט — חבר בפרופיל / MCP לפני הנחיה.",
    inflight: "כבר יש הנחיה בתהליך ליעד הזה — המתן לתשובה.",
    cursor_busy: "Cursor Direct עסוק — נסה שוב בעוד דקה.",
  };

  return json({
    ok: true,
    dispatched: queued.dispatched,
    awaiting: queued.awaiting,
    request_id: queued.requestId,
    reason: queued.reason,
    message: queued.reason
      ? reasonMessages[queued.reason] || queued.reason
      : undefined,
  });
}

/** Runs one autonomous iteration and returns outcome plus status. */
export async function handleRunIteration(
  ctx: GoalExecutionContext,
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const id = String(body.id || body.goal_id || "");
  if (!id) {
    return json({ error: "id required" }, 400);
  }
  const holder = userId ? `user:${userId}` : "api";
  const outcome = await runGoalIteration(supabase, tenantId, id, holder);
  const status = await getAutonomousGoalStatus(supabase, tenantId, id);
  return json({ outcome, status });
}
