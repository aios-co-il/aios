/**
 * Checks one lead against ManyChat: the subscriber its phone finds through
 * the phone_number field, compared with the id saved on the lead; with
 * autoFix a mismatch is corrected to the found id.
 */
import type { CheckClient } from "./caller.ts";
import { findByCustomField } from "./manychat-api.ts";
import { getPhoneCandidates } from "./phone.ts";

export interface LeadResult {
  lead_id: string;
  lead_name: string;
  phone: string;
  saved_id: string | null;
  found_id: string | null;
  found_status: string | null;
  match: "ok" | "mismatch" | "not_found" | "no_phone" | "deleted";
  action: "none" | "fixed" | "error";
  details: string;
}

export type CheckedLead = {
  id: string;
  contact_name: string | null;
  company_name: string | null;
  phone: string | null;
  manychat_subscriber_id: string | null;
};

const NONE = { id: null, status: null };

export type CheckContext = {
  supabase: CheckClient;
  apiKey: string;
  phoneFieldId: number;
  autoFix: boolean;
};

/** One result, its keys in the order the answer has always listed them. */
function result(
  lead: CheckedLead,
  leadName: string,
  phone: string,
  found: { id: string | null; status: string | null },
  match: LeadResult["match"],
  action: LeadResult["action"],
  details: string,
): LeadResult {
  return {
    lead_id: lead.id,
    lead_name: leadName,
    phone,
    saved_id: lead.manychat_subscriber_id,
    found_id: found.id,
    found_status: found.status,
    match,
    action,
    details,
  };
}

/** The lead's check result; waits 500ms before its lookup (rate limit). */
export async function checkLead(
  ctx: CheckContext,
  lead: CheckedLead,
): Promise<LeadResult> {
  const leadName = lead.contact_name || lead.company_name || "Unknown";
  const savedId = lead.manychat_subscriber_id;
  if (!lead.phone) {
    return result(
      lead,
      leadName,
      "",
      NONE,
      "no_phone",
      "none",
      "Lead has no phone number",
    );
  }
  const phoneCandidates = getPhoneCandidates(lead.phone);
  await new Promise((r) => setTimeout(r, 500));
  const found = await findByCustomField(
    ctx.apiKey,
    ctx.phoneFieldId,
    phoneCandidates,
  );
  if (!found) {
    return result(
      lead,
      leadName,
      lead.phone,
      NONE,
      "not_found",
      "none",
      `No subscriber found in ManyChat for phone ${lead.phone}`,
    );
  }
  if (found.status === "deleted") {
    console.error(
      `❌ DELETED SUBSCRIBER: Lead ${lead.id} (${leadName}) has saved_id=${savedId} but found subscriber ${found.id} is DELETED`,
    );
    return result(
      lead,
      leadName,
      lead.phone,
      { id: found.id, status: "deleted" },
      "deleted",
      "none",
      `Subscriber ${found.id} exists but is DELETED in ManyChat`,
    );
  }
  if (savedId === found.id) {
    return result(lead, leadName, lead.phone, found, "ok", "none", "IDs match");
  }
  console.error(
    `🔄 MISMATCH DETECTED: Lead ${lead.id} (${leadName}) has saved_id=${savedId} but ManyChat lookup found ${found.id}`,
  );
  let action: "fixed" | "error" = "error";
  let details = `Saved ID ${savedId} does not match found ID ${found.id}`;
  if (ctx.autoFix) {
    const { error: updateError } = await ctx.supabase
      .from("leads")
      .update({ manychat_subscriber_id: found.id })
      .eq("id", lead.id);
    if (updateError) {
      console.error(`❌ Failed to fix lead ${lead.id}:`, updateError);
      details += ` | Failed to fix: ${updateError.message}`;
    } else {
      action = "fixed";
      details += ` | FIXED: Updated to ${found.id}`;
    }
  }
  return result(lead, leadName, lead.phone, found, "mismatch", action, details);
}
