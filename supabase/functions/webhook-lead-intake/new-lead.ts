import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fetchFirstActiveLeadStageKey } from "../_shared/lead-pipeline-stage.ts";
import type { LeadClientContext } from "../_shared/lead-routing.ts";
import type { LeadPayload } from "./lead-payload.ts";
import { json } from "./respond.ts";

export type NewLeadInput = {
  payload: LeadPayload;
  leadSource: string;
  agencyId: string | null | undefined;
  tenantId: string | null;
  routedClient: LeadClientContext | null;
  parsedFormData: Record<string, string>;
  formQaSummary: unknown;
};

/** Inserts the new lead; answers 500 when the insert fails. */
export async function insertIntakeLead(
  supabase: SupabaseClient,
  input: NewLeadInput,
  // deno-lint-ignore no-explicit-any
): Promise<{ lead: any } | Response> {
  const {
    payload,
    leadSource,
    agencyId,
    tenantId,
    routedClient,
    parsedFormData,
  } = input;

  if (!tenantId) {
    return json({ success: false, error: "Missing tenant for new lead" }, 400);
  }

  const initialStatus = await fetchFirstActiveLeadStageKey(supabase, tenantId);
  if (!initialStatus.ok) {
    const message =
      initialStatus.reason === "query_failed"
        ? "Failed to load lead pipeline stages"
        : "No active lead pipeline stage configured for tenant";
    return json({ success: false, error: message }, 500);
  }

  const { data: lead, error } = await supabase
    .from("leads")
    .insert({
      company_name: payload.company_name || "",
      contact_name: payload.contact_name || null,
      email: payload.email || null,
      phone: payload.phone || null,
      source: leadSource,
      notes: payload.notes || null,
      monthly_budget: payload.monthly_budget || null,
      three_month_budget: payload.three_month_budget || null,
      products: payload.products || null,
      industry: payload.industry || null,
      campaign_name: payload.campaign_name?.trim() || null,
      agency_id: agencyId || null,
      client_id: routedClient?.client_id || null,
      form_data: parsedFormData,
      form_qa_summary: input.formQaSummary,
      tenant_id: tenantId,
      manychat_subscriber_id: payload.manychat_subscriber_id || null,
      status: initialStatus.stageKey,
    })
    .select()
    .single();

  if (error) {
    console.error("❌ Error inserting lead:", error);
    return json(
      {
        success: false,
        error: "Failed to create lead",
        details: error.message,
        code: error.code,
      },
      500,
    );
  }

  return { lead };
}
