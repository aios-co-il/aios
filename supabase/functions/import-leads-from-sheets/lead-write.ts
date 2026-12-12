/**
 * Saves a sheet row's lead: a matched lead gets only the fields it is missing
 * (and a status past "new"), anything else is inserted. Write errors throw.
 */
import type { LeadFields } from "./lead-fields.ts";
import type { ImportCaller } from "./caller.ts";

export type SavedLead = {
  leadId: string;
  change: "updated" | "inserted" | null;
};

/** Updates the matched lead or inserts a new one. */
export async function saveLead(
  supabaseAdmin: ImportCaller["admin"],
  existingLead: LeadFields | null,
  leadData: LeadFields,
): Promise<SavedLead> {
  let leadId: string;
  let change: SavedLead["change"] = null;

  if (existingLead) {
    // Only update fields that are empty in existing lead but have values in new data
    const updates: Record<string, any> = {};
    let hasUpdates = false;

    const existingLeadRecord = existingLead as Record<string, any>;

    // Fields to check and update if empty
    const fieldsToCheck = [
      "contact_name",
      "email",
      "phone",
      "notes",
      "monthly_budget",
      "three_month_budget",
      "products",
      "campaign_name",
      "industry",
      "folder_link",
    ];

    for (const field of fieldsToCheck) {
      if (!existingLeadRecord[field] && leadData[field]) {
        updates[field] = leadData[field];
        hasUpdates = true;
      }
    }

    // Always update if new status is more advanced (not 'new')
    if (
      leadData.status &&
      leadData.status !== "new" &&
      existingLead.status === "new"
    ) {
      updates.status = leadData.status;
      hasUpdates = true;
    }

    if (hasUpdates) {
      updates.updated_at = new Date().toISOString();

      const { error: updateError } = await supabaseAdmin
        .from("leads")
        .update(updates)
        .eq("id", existingLead.id);

      if (updateError) {
        throw updateError;
      }
      change = "updated";
    }
    leadId = existingLead.id;
  } else {
    // Insert new lead
    const { data: newLead, error: insertError } = await supabaseAdmin
      .from("leads")
      .insert(leadData)
      .select("id")
      .single();

    if (insertError) {
      throw insertError;
    }
    leadId = newLead.id;
    change = "inserted";
  }
  return { leadId, change };
}
