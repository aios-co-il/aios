import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Archives an active lead within the resolved tenant scope. */
export async function executeDeleteLead(
  args: { lead_id: string },
  context: Pick<ToolExecutionContext, "supabase" | "accessibleTenantIds">,
) {
  const { supabase, accessibleTenantIds } = context;
  const input = deleteLeadInputSchema.parse(args);

  const { data, error } = await supabase
    .from("leads")
    .update({ archived_at: new Date().toISOString(), archived_by: null })
    .eq("id", input.lead_id)
    .in("tenant_id", accessibleTenantIds)
    .is("archived_at", null)
    .select("id")
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error("הליד לא נמצא או כבר בארכיון");
  }
  return { success: true, archived_id: input.lead_id };
}

const deleteLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);
