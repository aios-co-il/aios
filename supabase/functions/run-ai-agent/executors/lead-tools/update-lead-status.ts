import { z } from "npm:zod@3.25.76";
import { resolveLeadPipelineStageKey } from "../../../_shared/lead-pipeline-stage.ts";
import {
  toolInputObjectSchema,
  optionalToolTextSchema,
} from "../../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Updates lead status within the resolved tenant scope. */
export async function executeUpdateLeadStatus(
  args: { lead_id: string; status: string },
  context: Pick<
    ToolExecutionContext,
    "supabase" | "accessibleTenantIds" | "tenantId"
  >,
) {
  const { supabase, accessibleTenantIds, tenantId } = context;
  const input = updateLeadStatusInputSchema.parse(args);
  if (!tenantId || !accessibleTenantIds.includes(tenantId)) {
    throw new Error("Lead not found");
  }

  const { data: leadRow, error: leadError } = await supabase
    .from("leads")
    .select("tenant_id")
    .eq("id", input.lead_id)
    .eq("tenant_id", tenantId)
    .single();
  if (leadError || !leadRow?.tenant_id) {
    throw leadError ?? new Error("Lead not found");
  }

  const resolved = await resolveLeadPipelineStageKey(
    supabase,
    leadRow.tenant_id,
    input.status,
  );
  if (!resolved.ok) {
    if (resolved.reason === "query_failed") {
      throw new Error("Failed to load lead pipeline stages");
    }
    throw new Error("No active lead pipeline stage configured for tenant");
  }

  const { data, error } = await supabase
    .from("leads")
    .update({ status: resolved.stageKey })
    .eq("id", input.lead_id)
    .eq("tenant_id", tenantId)
    .select("id, company_name, status")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

/** The lead and the status text; org-approval/actions.ts reads the same input. */
export const updateLeadStatusInputSchema = toolInputObjectSchema.pipe(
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
