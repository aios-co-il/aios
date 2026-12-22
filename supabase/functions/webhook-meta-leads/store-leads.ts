// Saving parsed leads into one tenant's leads table: a lead whose phone or email
// the tenant already has is skipped, every other one is inserted as new.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { fetchFirstActiveLeadStageKey } from "../_shared/lead-pipeline-stage.ts";
import { buildLeadNotes, normalizePhone } from "./lead-row.ts";
import type { ParsedLead } from "./payload.ts";

/** Where the leads go: the tenant, its agency and the lead source. */
export interface LeadTarget {
  tenantId: string;
  agencyId: string;
  source: string;
}

/** How many leads were created and skipped, and the errors of the rest. */
export interface StoreResult {
  created: number;
  skipped: number;
  errors: Array<string>;
}

/** Whether the tenant already has a lead with this phone (last 9 digits) or email. */
async function isDuplicate(
  supabase: SupabaseClient,
  tenantId: string,
  lead: ParsedLead,
): Promise<boolean> {
  const normalizedPhone = normalizePhone(lead.phone);
  if (normalizedPhone) {
    const { data: existingByPhone } = await supabase
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("phone", `%${normalizedPhone.slice(-9)}%`)
      .limit(1);
    if (existingByPhone?.length) {
      return true;
    }
  }
  if (lead.email) {
    const { data: existingByEmail } = await supabase
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("email", lead.email)
      .limit(1);
    if (existingByEmail?.length) {
      return true;
    }
  }
  return false;
}

/** Saves each lead in turn; one lead's failure doesn't stop the others. */
export async function storeLeads(
  supabase: SupabaseClient,
  target: LeadTarget,
  leads: Array<ParsedLead>,
): Promise<StoreResult> {
  const result: StoreResult = { created: 0, skipped: 0, errors: [] };
  const initialStage = await fetchFirstActiveLeadStageKey(
    supabase,
    target.tenantId,
  );
  if (!initialStage.ok) {
    result.errors.push(
      initialStage.reason === "query_failed"
        ? "Failed to load lead pipeline stages"
        : "No active lead pipeline stage configured",
    );
    return result;
  }
  for (const lead of leads) {
    try {
      if (await isDuplicate(supabase, target.tenantId, lead)) {
        result.skipped++;
        continue;
      }
      const { error: insertError } = await supabase.from("leads").insert({
        company_name: lead.name || lead.company_name || "ליד מ-Meta",
        contact_name: lead.contact_name || lead.full_name || lead.name || "",
        email: lead.email || null,
        phone: lead.phone || null,
        source: target.source,
        campaign_name: lead.campaign_name?.trim() || null,
        agency_id: target.agencyId,
        tenant_id: target.tenantId,
        notes: buildLeadNotes(lead),
        status: initialStage.stageKey,
      });
      if (insertError) {
        console.error("webhook-meta-leads insert:", insertError);
        result.errors.push("Insert error");
      } else {
        result.created++;
      }
    } catch (err) {
      console.error("webhook-meta-leads lead:", err);
      result.errors.push("Lead processing error");
    }
  }
  return result;
}
