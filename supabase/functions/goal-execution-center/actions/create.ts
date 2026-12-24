import {
  addGoalMilestone,
  createUnifiedGoal,
  findDuplicateGoals,
} from "../../_shared/goal-execution.ts";
import { runGoalIteration } from "../../_shared/autonomous-goal-engine.ts";
import type { GoalExecutionContext } from "../context.ts";
import { json } from "../respond.ts";

/** Creates a unified goal, optionally autonomous, with optional milestones. */
export async function handleCreate(
  ctx: GoalExecutionContext,
  action: "create" | "autonomous_create",
): Promise<Response> {
  const { supabase, tenantId, userId, body } = ctx;
  const title = String(body.title || "").trim();
  if (!title) {
    throw new Error("title required");
  }
  const autonomous = action === "autonomous_create" || !!body.autonomous;
  const duplicates = await findDuplicateGoals(supabase, tenantId, title);
  const created = await createUnifiedGoal(supabase, {
    tenantId,
    title,
    description: body.description,
    dueDate: body.due_date,
    priority: body.priority,
    completionCriteria: body.completion_criteria,
    nextAction: body.next_action,
    ownerUserId: userId,
    actorUserId: userId,
    autonomous,
    objective: body.objective || body.description,
    constraints: body.constraints,
    scope: body.scope,
    riskLevel: body.risk_level,
    successCriteria: body.success_criteria,
    agentId: body.agent_id,
  });
  const { goal, criteria, autonomous_deferred, notice } = created;
  if (!autonomous && body.milestones && Array.isArray(body.milestones)) {
    for (const [i, m] of body.milestones.entries()) {
      if (m?.title) {
        await addGoalMilestone(supabase, {
          tenantId,
          goalId: goal.id,
          title: String(m.title),
          description: m.description,
          dueDate: m.due_date,
          sortOrder: i,
          actorUserId: userId,
        });
      }
    }
  }

  let kick: { status?: string; summary?: string; error?: string } | undefined;
  if (autonomous && goal.autonomous_mode && !autonomous_deferred) {
    try {
      const holder = userId ? `user:${userId}` : "create";
      const outcome = await runGoalIteration(
        supabase,
        tenantId,
        goal.id,
        holder,
      );
      kick = { status: outcome.status, summary: outcome.summary };
    } catch (kickErr: unknown) {
      kick = {
        error: kickErr instanceof Error ? kickErr.message : String(kickErr),
      };
    }
  }

  return json({
    goal,
    criteria,
    possible_duplicates: duplicates.slice(0, 5),
    autonomous_deferred,
    notice,
    kick,
  });
}
