import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { addGoalMilestone } from "../../_shared/goal-execution.ts";

type AddGoalMilestoneArgs = {
  goal_id: string;
  title: string;
  description?: string;
  due_date?: string;
};

/** Preserves the existing add_goal_milestone executor and side-effect order. */
export async function executeAddGoalMilestone(
  args: AddGoalMilestoneArgs,
  context: ToolExecutionContext,
) {
  const input = addGoalMilestoneInputSchema.parse(args);

  const { supabase, tenantId, actorUserId } = context;

  const milestone = await addGoalMilestone(supabase, {
    tenantId,
    goalId: String(args.goal_id),
    title: String(args.title),
    description: input.description,
    dueDate: input.due_date,
    actorUserId,
  });
  return { milestone };
}

/** Fields consumed by addGoalMilestone; parse once before executing the tool. */
const addGoalMilestoneInputSchema = toolInputObjectSchema.pipe(
  z.object({
    description: optionalToolTextSchema,
    due_date: optionalToolTextSchema,
  }),
);
