import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import { addGoalBlocker } from "../../_shared/goal-execution.ts";

type AddGoalBlockerArgs = {
  goal_id: string;
  title: string;
  description?: string;
};

export async function executeAddGoalBlocker(
  args: AddGoalBlockerArgs,
  context: ToolExecutionContext,
) {
  const input = addGoalBlockerInputSchema.parse(args);

  const { supabase, tenantId, actorUserId } = context;

  const blocker = await addGoalBlocker(supabase, {
    tenantId,
    goalId: input.goal_id,
    title: input.title,
    description: input.description,
    actorUserId,
  });
  return { blocker };
}

const addGoalBlockerInputSchema = toolInputObjectSchema.pipe(
  z.object({
    goal_id: z.string(),
    title: z.string(),
    description: z.string().optional(),
  }),
);
