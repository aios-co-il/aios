/** A call from a new phone: a cold_call lead at the tenant's first stage. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { triggerAutomation } from "./automation.ts";
import type { CallFields } from "./call-fields.ts";
import { formatPhoneForStorage } from "./phone.ts";
import { respond } from "./respond.ts";

/** Inserts the lead and starts both the Maskyoo and the new-lead automations. */
export async function createLead(
  supabase: SupabaseClient,
  tenantId: string,
  agencyId: string | null,
  call: CallFields,
): Promise<Response> {
  const initialStatus = await firstStageKey(supabase, tenantId);
  const { data: lead, error: insertError } = await supabase
    .from("leads")
    .insert({
      company_name: companyName(call),
      contact_name: call.contactName || null,
      phone: formatPhoneForStorage(call.phone),
      source: "cold_call", // Maskyoo calls map to cold_call enum
      notes: leadNotes(call),
      agency_id: agencyId || null,
      tenant_id: tenantId,
      status: initialStatus,
    })
    .select()
    .single();

  if (insertError) {
    console.error("❌ Error creating lead:", insertError);
    return respond(500, {
      success: false,
      error: "Failed to create lead",
      details: insertError.message,
    });
  }

  try {
    await triggerAutomation(supabase, "inbound_webhook_lead", tenantId, {
      lead_id: lead.id,
      phone: call.phone,
      source: "maskyoo",
      is_new: true,
    });
    // lead_created runs the general new-lead automations, such as WhatsApp notifications.
    await triggerAutomation(supabase, "lead_created", tenantId, {
      lead_id: lead.id,
      id: lead.id,
      phone: lead.phone,
      contact_name: lead.contact_name,
      company_name: lead.company_name,
      source: lead.source,
      status: lead.status,
      agency_id: lead.agency_id,
      email: lead.email || null,
      notes: lead.notes || null,
    });
  } catch (automationError) {
    console.error("⚠️ Failed to trigger automation:", automationError);
  }

  return respond(200, {
    success: true,
    lead_id: lead.id,
    message: "Lead created successfully",
  });
}

/** The key of the tenant's first active pipeline stage, else "new". */
async function firstStageKey(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string> {
  const { data: firstStage } = await supabase
    .from("lead_pipeline_stages")
    .select("stage_key")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();
  return firstStage?.stage_key || "new";
}

/** The description, else the number called, else a generic Maskyoo name. */
function companyName({ description, maskyooNumber }: CallFields): string {
  let name = description || `ליד מ-Maskyoo`;
  if (maskyooNumber && !description) {
    name = `שיחה למספר ${maskyooNumber}`;
  }
  return name;
}

/** The Maskyoo number, call status and duration, and when the lead came in. */
function leadNotes(call: CallFields): string {
  let notes = "";
  if (call.maskyooNumber) {
    notes += `מספר Maskyoo: ${call.maskyooNumber}\n`;
  }
  if (call.callStatus) {
    notes += `סטטוס שיחה: ${call.callStatus}\n`;
  }
  if (call.callDuration) {
    notes += `משך שיחה: ${call.callDuration}\n`;
  }
  notes += `נקלט: ${new Date().toLocaleString("he-IL")}`;
  return notes.trim();
}
