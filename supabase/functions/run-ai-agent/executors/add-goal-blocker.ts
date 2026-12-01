import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { addGoalBlocker } from "../../_shared/goal-execution.ts";

type AddGoalBlockerArgs = {
  goal_id: string;
  title: string;
  description?: string;
};

/** Preserves the existing add_goal_blocker executor and side-effect order. */
export async function executeAddGoalBlocker(
  args: AddGoalBlockerArgs,
  context: ToolExecutionContext,
) {
  const input = addGoalBlockerInputSchema.parse(args);

  const { supabase, tenantId, actorUserId } = context;

  const blocker = await addGoalBlocker(supabase, {
    tenantId,
    goalId: String(args.goal_id),
    title: String(args.title),
    description: input.description,
    actorUserId,
  });
  return { blocker };
}

/** Fields consumed by addGoalBlocker; parse once before executing the tool. */
const addGoalBlockerInputSchema = toolInputObjectSchema.pipe(
  z.object({
    description: optionalToolTextSchema,
  }),
);
