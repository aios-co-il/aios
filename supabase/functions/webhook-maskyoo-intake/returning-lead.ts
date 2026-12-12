/** A call from a phone the tenant already has: note it and reopen the lead. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  applyRepeatInboundReopen,
  type LeadOriginRow,
  reopenRepeatLead,
} from "../_shared/lead-repeat-reopen.ts";
import { triggerAutomation } from "./automation.ts";
import type { CallFields } from "./call-fields.ts";
import { phonesMatch } from "./phone.ts";
import { respond } from "./respond.ts";

/** A leads row; the reopen fields are read loosely, as the table returns them. */
type LeadRow = LeadOriginRow & {
  id: string;
  tenant_id: string | null;
  [column: string]: any;
};

/** The tenant's lead with this phone, if any. */
export async function findReturningLead(
  supabase: SupabaseClient,
  tenantId: string,
  phone: string,
): Promise<LeadRow | undefined> {
  const { data: existingLeads } = await supabase
    .from("leads")
    .select("*")
    .eq("tenant_id", tenantId);
  return existingLeads?.find((l: LeadRow) => phonesMatch(l.phone, phone));
}

/** Appends the call to the lead's notes, reopens it and starts its automations. */
export async function updateReturningLead(
  supabase: SupabaseClient,
  tenantId: string,
  existingLead: LeadRow,
  call: CallFields,
): Promise<Response> {
  const updates = returningLeadUpdates(existingLead, call);
  const { error: updateError } = await reopenRepeatLead(
    supabase,
    existingLead,
    updates,
    { source: "cold_call" },
  );
  if (updateError) {
    console.error("❌ Error updating existing lead:", updateError);
  }

  try {
    await triggerAutomation(supabase, "inbound_webhook_lead", tenantId, {
      lead_id: existingLead.id,
      phone: call.phone,
      source: "maskyoo",
      is_update: true,
    });
  } catch (automationError) {
    console.error("⚠️ Failed to trigger automation:", automationError);
  }

  return respond(200, {
    success: true,
    lead_id: existingLead.id,
    message: "Existing lead updated with call info",
    duplicate: true,
  });
}

/** The note line, a contact name the lead lacks, and the reopen fields. */
function returningLeadUpdates(
  existingLead: LeadRow,
  call: CallFields,
): Record<string, unknown> {
  const { maskyooNumber, callStatus, callDuration, contactName } = call;
  const newNote = `[${new Date().toISOString()}] שיחה נכנסת מ-Maskyoo${maskyooNumber ? ` (${maskyooNumber})` : ""}${callStatus ? ` - סטטוס: ${callStatus}` : ""}${callDuration ? ` - משך: ${callDuration}` : ""}`;
  const existingNotes = existingLead.notes || "";
  const updates: Record<string, unknown> = {
    notes: existingNotes ? `${existingNotes}\n${newNote}` : newNote,
    updated_at: new Date().toISOString(),
  };
  if (!existingLead.contact_name && contactName) {
    updates.contact_name = contactName;
  }
  Object.assign(
    updates,
    applyRepeatInboundReopen(existingLead, { source: "cold_call" }),
  );
  return updates;
}
