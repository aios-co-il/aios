import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolNumberSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type ListGoalsArgs = { status?: string; limit?: number };

/** Preserves the existing list_goals executor and side-effect order. */
export async function executeListGoals(
  args: ListGoalsArgs,
  context: ToolExecutionContext,
) {
  const input = listGoalsInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  let query = supabase
    .from("goals")
    .select(
      "id, title, description, status, progress_percent, parent_goal_id, due_date, owner_type, owner_id, created_at",
    )
    .in("tenant_id", accessibleTenantIds)
    .order("created_at", { ascending: false })
    .limit(input.limit || 20);
  if (args.status) {
    query = query.eq("status", args.status);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return { count: data.length, goals: data };
}

/** Fields consumed by listGoals; parse once before executing the tool. */
const listGoalsInputSchema = toolInputObjectSchema.pipe(
  z.object({
    limit: optionalToolNumberSchema,
  }),
);
