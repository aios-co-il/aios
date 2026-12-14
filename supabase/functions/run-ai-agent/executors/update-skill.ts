import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import type { ToolExecutionContext } from "../tool-context.ts";
import type { TablesUpdate } from "../../_shared/database.types.ts";

type UpdateSkillArgs = {
  skill_id: string;
  body: string;
  description?: string;
  change_note?: string;
};

export async function executeUpdateSkill(
  args: UpdateSkillArgs,
  context: ToolExecutionContext,
) {
  const input = updateSkillInputSchema.parse(args);

  const { supabase, tenantId } = context;

  const { data: current, error: lookupError } = await supabase
    .from("ai_skills")
    .select("id, version, name")
    .eq("id", input.skill_id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (lookupError) {
    throw lookupError;
  }
  if (!current) {
    return { error: "Skill not found" };
  }
  const updates: TablesUpdate<"ai_skills"> = {
    steps: input.body,
    version: (current.version || 1) + 1,
    updated_at: new Date().toISOString(),
  };
  if (input.description) {
    updates.description = input.description;
  }
  const { data, error } = await supabase
    .from("ai_skills")
    .update(updates)
    .eq("id", input.skill_id)
    .eq("tenant_id", tenantId)
    .select("id, name, version")
    .single();
  if (error) {
    throw error;
  }
  console.log(
    `[Hermes] Skill updated: ${data.name} v${data.version} - ${input.change_note || ""}`,
  );
  return {
    skill_id: data.id,
    name: data.name,
    version: data.version,
    message: "הסקיל עודכן.",
  };
}

const updateSkillInputSchema = toolInputObjectSchema.pipe(
  z.object({
    skill_id: z.string({ required_error: "skill_id is required" }),
    body: z.string(),
    description: z.string().optional(),
    change_note: z.string().optional(),
  }),
);
