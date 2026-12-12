/**
 * The tenant's lead a sheet row is: same phone after normalizing (0 -> 972,
 * no spaces or punctuation), else the same email ignoring case.
 */
import type { LeadFields } from "./lead-fields.ts";
import type { ImportCaller } from "./caller.ts";

// Normalize phone for comparison
function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }
  return phone.replace(/[\s\-().+]/g, "").replace(/^0/, "972");
}

/** The existing lead the row matches, or null. */
export async function findExistingLead(
  supabaseAdmin: ImportCaller["admin"],
  tenantId: string,
  leadData: LeadFields,
): Promise<LeadFields | null> {
  // Check if lead exists by phone or email using normalized comparison
  let existingLead = null;
  const normalizedPhone = normalizePhone(leadData.phone);
  const normalizedEmail = leadData.email?.trim().toLowerCase() || null;

  if (normalizedPhone) {
    // Fetch all leads to do normalized phone comparison
    const { data: leadsByPhone } = await supabaseAdmin
      .from("leads")
      .select(
        "id, phone, email, company_name, contact_name, notes, monthly_budget, three_month_budget, products, campaign_name, industry, folder_link, source, status",
      )
      .eq("tenant_id", tenantId);

    existingLead =
      leadsByPhone?.find((l) => normalizePhone(l.phone) === normalizedPhone) ||
      null;
  }

  if (!existingLead && normalizedEmail) {
    const { data } = await supabaseAdmin
      .from("leads")
      .select(
        "id, phone, email, company_name, contact_name, notes, monthly_budget, three_month_budget, products, campaign_name, industry, folder_link, source, status",
      )
      .eq("tenant_id", tenantId)
      .ilike("email", normalizedEmail)
      .maybeSingle();
    existingLead = data;
  }
  return existingLead;
}
