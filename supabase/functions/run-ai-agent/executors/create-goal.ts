import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateGoalArgs = {
  title: string;
  description?: string;
  parent_goal_id?: string;
  due_date?: string;
  owner_type?: "agent" | "campaigner";
  owner_id?: string;
};

/** Preserves the existing create_goal executor and side-effect order. */
export async function executeCreateGoal(
  args: CreateGoalArgs,
  context: ToolExecutionContext,
) {
  const input = createGoalInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("goals")
    .insert({
      tenant_id: tenantId,
      title: input.title,
      description: input.description || null,
      parent_goal_id: input.parent_goal_id || null,
      due_date: input.due_date || null,
      owner_type: input.owner_type || "agent",
      owner_id: input.owner_id || null,
      status: "active",
      progress_percent: 0,
    })
    .select("id, title, status")
    .single();
  if (error) {
    throw error;
  }
  return { goal_id: data.id, title: data.title, status: data.status };
}

/** Fields consumed by createGoal; parse once before executing the tool. */
const createGoalInputSchema = toolInputObjectSchema.pipe(
  z.object({
    title: optionalToolTextSchema.pipe(
      z.string({ required_error: "title is required" }),
    ),
    description: optionalToolTextSchema,
    parent_goal_id: z
      .union([z.string(), z.number().transform(String)])
      .optional(),
    due_date: optionalToolTextSchema,
    owner_type: optionalToolTextSchema,
    owner_id: optionalToolTextSchema,
  }),
);
