import { nullableToolTextSchema } from "../tool-input-schemas.ts";
import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolBooleanSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { TablesUpdate } from "../../_shared/database.types.ts";

type UpdateAgentArgs = {
  agent_id: string;
  name?: string;
  talent?: string;
  personality?: string;
  soul?: string;
  engine?: string;
  active?: boolean;
};

export async function executeUpdateAgent(
  args: UpdateAgentArgs,
  context: ToolExecutionContext,
) {
  const input = updateAgentInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  const updates: TablesUpdate<"ai_agents"> = {};
  if (args.name !== undefined) {
    updates.name = input.name;
  }
  if (args.engine !== undefined) {
    updates.engine = input.engine;
  }
  for (const key of ["talent", "personality", "soul"] as const) {
    if (args[key] !== undefined) {
      updates[key] = input[key];
    }
  }
  if (args.active !== undefined) {
    updates.active = args.active === null ? null : input.active;
  }
  const { data, error } = await supabase
    .from("ai_agents")
    .update(updates)
    .eq("id", input.agent_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, name, active")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** Fields consumed by updateAgent; parse once before executing the tool. */
const updateAgentInputSchema = toolInputObjectSchema.pipe(
  z.object({
    talent: nullableToolTextSchema,
    personality: nullableToolTextSchema,
    soul: nullableToolTextSchema,
    name: optionalToolTextSchema,
    engine: optionalToolTextSchema,
    active: toolBooleanSchema.nullable(),
    agent_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "agent_id is required" }),
    ),
  }),
);
