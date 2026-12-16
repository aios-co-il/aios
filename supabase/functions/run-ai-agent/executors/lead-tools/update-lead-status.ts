import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Updates lead status within the resolved tenant scope. */
export async function executeUpdateLeadStatus(
  args: { lead_id: string; status: string },
  context: Pick<ToolExecutionContext, "supabase" | "accessibleTenantIds">,
) {
  const { supabase, accessibleTenantIds } = context;
  const input = updateLeadStatusInputSchema.parse(args);

  const { data, error } = await supabase
    .from("leads")
    .update({ status: input.status })
    .eq("id", input.lead_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, company_name, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

const updateLeadStatusInputSchema = toolInputObjectSchema.pipe(
  z.object({
    status: optionalToolTextSchema.pipe(
      z
        .string({ required_error: "status is required" })
        .trim()
        .min(1, "status is required"),
    ),
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);
