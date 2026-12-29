import { z } from "npm:zod@3.25.76";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";
import {
  resolveLeadStatusChange,
  type LeadStatusRequest,
} from "./lead-status-options.ts";

/** Sets a lead's pipeline stage, its response status, or both, in the caller's org. */
export async function executeUpdateLeadStatus(
  args: LeadStatusRequest & { lead_id: string },
  context: Pick<
    ToolExecutionContext,
    "supabase" | "accessibleTenantIds" | "tenantId"
  >,
) {
  const { supabase, accessibleTenantIds, tenantId } = context;
  const { lead_id, ...request } = updateLeadStatusInputSchema.parse(args);
  if (!tenantId || !accessibleTenantIds.includes(tenantId)) {
    throw new Error("Lead not found");
  }

  const { data: leadRow, error: leadError } = await supabase
    .from("leads")
    .select("tenant_id")
    .eq("id", lead_id)
    .eq("tenant_id", tenantId)
    .single();
  if (leadError || !leadRow?.tenant_id) {
    throw leadError ?? new Error("Lead not found");
  }

  const change = await resolveLeadStatusChange(
    supabase,
    leadRow.tenant_id,
    request,
  );
  if (!change.ok) {
    return change.answer;
  }

  const { data, error } = await supabase
    .from("leads")
    .update(change.values)
    .eq("id", lead_id)
    .eq("tenant_id", tenantId)
    .select("id, company_name, status, response_status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** A blank name counts as not given. */
const optionalNameSchema = optionalToolTextSchema.transform(
  (name) => name?.trim() || undefined,
);

/** The lead and the names to set; org-approval/actions.ts reads the same input. */
export const updateLeadStatusInputSchema = toolInputObjectSchema.pipe(
  z
    .object({
      status: optionalNameSchema,
      response_status: optionalNameSchema,
      lead_id: optionalToolTextSchema.pipe(
        z.string({ required_error: "lead_id is required" }),
      ),
    })
    .refine((input) => input.status || input.response_status, {
      message: "status or response_status is required",
    }),
);
