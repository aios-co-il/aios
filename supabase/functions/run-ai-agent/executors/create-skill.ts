import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import {
  optionalToolTextSchema,
  toolStringListSchema,
} from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";

type CreateSkillArgs = {
  name: string;
  description: string;
  body: string;
  trigger_phrases?: Array<string>;
};

export async function executeCreateSkill(
  args: CreateSkillArgs,
  context: ToolExecutionContext,
) {
  const input = createSkillInputSchema.parse(args);

  const { supabase, tenantId, userId } = context;

  const { data, error } = await supabase
    .from("ai_skills")
    .insert({
      tenant_id: tenantId,
      user_id: userId !== "system" ? userId : null,
      name: input.name,
      description: input.description,
      steps: input.body,
      trigger_phrases: input.trigger_phrases ?? [],
      created_by_agent: true,
      is_active: true,
      version: 1,
    })
    .select("id, name, version")
    .single();
  if (error) {
    throw error;
  }
  console.log(`[Hermes] Skill created by Carmen: ${data.name} (id=${data.id})`);
  return {
    skill_id: data.id,
    name: data.name,
    version: data.version,
    message: "הסקיל נשמר. אשתמש בו אוטומטית במשימות דומות בעתיד.",
  };
}

/** Fields consumed by createSkill; parse once before executing the tool. */
const createSkillInputSchema = toolInputObjectSchema.pipe(
  z.object({
    name: optionalToolTextSchema.pipe(
      z.string({ required_error: "name is required" }),
    ),
    description: optionalToolTextSchema.pipe(
      z.string({ required_error: "description is required" }),
    ),
    body: optionalToolTextSchema.pipe(
      z.string({ required_error: "body is required" }),
    ),
    trigger_phrases: toolStringListSchema,
  }),
);
