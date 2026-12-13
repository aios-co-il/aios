import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { requireUpdateEntityScope } from "../../database-contracts.ts";

/** Records lead activity after checking the lead belongs to an accessible tenant. */
export async function executeAddLeadUpdate(
  args: { lead_id: string; content: string },
  context: Pick<
    ToolExecutionContext,
    "supabase" | "accessibleTenantIds" | "actorUserId"
  >,
) {
  const { supabase, accessibleTenantIds, actorUserId } = context;
  const input = addLeadUpdateInputSchema.parse(args);

  await requireUpdateEntityScope(
    supabase,
    "leads",
    input.lead_id,
    accessibleTenantIds,
  );
  const { data, error } = await supabase
    .from("lead_updates")
    .insert({
      lead_id: input.lead_id,
      user_id: actorUserId,
      content: input.content,
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return { update_id: data.id };
}

const addLeadUpdateInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
    content: optionalToolTextSchema.pipe(
      z.string({ required_error: "content is required" }),
    ),
  }),
);
