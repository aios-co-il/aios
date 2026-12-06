import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";
import { leadUpdateFields, type LeadFields } from "./lead-update-fields.ts";

/** Applies lead field changes within the resolved tenant scope. */
export async function executeUpdateLead(
  args: LeadFields & { lead_id: string },
  context: Pick<ToolExecutionContext, "supabase" | "accessibleTenantIds">,
) {
  const { supabase, accessibleTenantIds } = context;
  const input = updateLeadInputSchema.parse(args);

  const updates = leadUpdateFields(args);
  const { data, error } = await supabase
    .from("leads")
    .update(updates)
    .eq("id", input.lead_id)
    .in("tenant_id", accessibleTenantIds)
    .select("id, company_name, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

const updateLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    lead_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "lead_id is required" }),
    ),
  }),
);
