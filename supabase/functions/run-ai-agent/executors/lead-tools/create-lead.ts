import { z } from "npm:zod@3.25.76";
import { fetchFirstActiveLeadStageKey } from "../../../_shared/lead-pipeline-stage.ts";
import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import type { LeadFields } from "./lead-update-fields.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Creates a lead after resolving its agency and required company name. */
export async function executeCreateLead(
  args: LeadFields,
  context: Pick<
    ToolExecutionContext,
    "supabase" | "tenantId" | "accessibleTenantIds"
  >,
) {
  const { supabase, tenantId, accessibleTenantIds } = context;
  const input = createLeadInputSchema.parse(args);

  // tenant-scope: agency lookup retains the caller-resolved tenant set used by this creation flow (AIO-95).
  const { data: agency } = await supabase
    .from("agencies")
    .select("id")
    .in("tenant_id", accessibleTenantIds)
    .limit(1)
    .single();
  const companyName = input.company_name || input.contact_name;
  if (companyName == null) {
    throw new Error("leads.company_name is required");
  }
  const stageResult = await fetchFirstActiveLeadStageKey(supabase, tenantId);
  if (!stageResult.ok) {
    if (stageResult.reason === "query_failed") {
      throw new Error("Failed to load lead pipeline stages");
    }
    throw new Error("No active lead pipeline stage configured for tenant");
  }
  const { data, error } = await supabase
    .from("leads")
    .insert({
      ...args,
      contact_name: input.contact_name,
      status: stageResult.stageKey,
      agency_id: agency?.id,
      tenant_id: tenantId,
      company_name: companyName,
    })
    .select("id, company_name, contact_name, status")
    .single();
  if (error) {
    throw error;
  }
  return {
    lead_id: data.id,
    company_name: data.company_name,
    status: data.status,
  };
}

const optionalLeadNameSchema = z
  .union([z.string(), z.number().transform(String)])
  .optional();

const createLeadInputSchema = toolInputObjectSchema.pipe(
  z.object({
    company_name: optionalLeadNameSchema,
    contact_name: optionalLeadNameSchema.nullable(),
  }),
);
