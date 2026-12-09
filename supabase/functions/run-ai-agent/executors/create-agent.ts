import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateAgentArgs = {
  name: string;
  talent: string;
  personality?: string;
  soul?: string;
  engine?: string;
};

export async function executeCreateAgent(
  args: CreateAgentArgs,
  context: ToolExecutionContext,
) {
  const input = createAgentInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data, error } = await supabase
    .from("ai_agents")
    .insert({
      tenant_id: tenantId,
      name: input.name,
      talent: input.talent,
      personality: input.personality || null,
      soul: input.soul || null,
      engine: input.engine || "gemini-3-flash",
      active: true,
    })
    .select("id, name")
    .single();
  if (error) {
    throw error;
  }
  return {
    agent_id: data.id,
    name: data.name,
    message: `סוכן ${data.name} נוצר בהצלחה תחת כרמן`,
  };
}

/** Fields consumed by createAgent; parse once before executing the tool. */
const createAgentInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    talent: optionalToolTextSchema,
    personality: optionalToolTextSchema,
    soul: optionalToolTextSchema,
    engine: optionalToolTextSchema,
  }),
);
