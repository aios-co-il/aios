// What one parsed lead becomes in the leads table: its phone for the
// duplicate check and its notes.
import type { ParsedLead } from "./payload.ts";

/** The phone without separators and with 972 for a leading 0, or null. */
export function normalizePhone(
  phone: string | null | undefined,
): string | null {
  if (!phone) {
    return null;
  }
  return phone.replace(/[\s\-().+]/g, "").replace(/^0/, "972");
}

/** The lead's notes: its source, then the form, campaign, ad and leadgen id it names. */
export function buildLeadNotes(lead: ParsedLead): string {
  const parts: Array<string> = ["מקור: Meta Lead Ads"];
  if (lead.form_name) {
    parts.push(`טופס: ${lead.form_name}`);
  }
  if (lead.campaign_name) {
    parts.push(`קמפיין: ${lead.campaign_name}`);
  }
  if (lead.ad_name) {
    parts.push(`מודעה: ${lead.ad_name}`);
  }
  if (lead.leadgen_id) {
    parts.push(`leadgen_id: ${lead.leadgen_id}`);
  }
  return parts.join("\n");
}
