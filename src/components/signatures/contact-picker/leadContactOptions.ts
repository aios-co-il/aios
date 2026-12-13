import { supabase } from "@/integrations/supabase/client";
import { splitContactName } from "../signatureContactUtils";
import type { ContactOption } from "./contactPickerTypes";

/** The tenant's open leads (up to 500) as pickable contacts. */
export async function fetchLeadContactOptions(
  tenantId: string,
): Promise<Array<ContactOption>> {
  const { data, error } = await supabase
    .from("leads")
    .select("id, contact_name, company_name, email, phone")
    .eq("tenant_id", tenantId)
    .is("archived_at", null)
    .order("contact_name")
    .limit(500);
  if (error) {
    throw error;
  }

  return (data || []).map((r) => {
    const displayName = r.contact_name || r.company_name || "ללא שם";
    const { firstName, lastName } = splitContactName(displayName);
    const label =
      r.company_name && r.contact_name
        ? `${r.contact_name} (${r.company_name})`
        : r.company_name || r.contact_name || "ללא שם";
    return {
      key: `lead:${r.id}`,
      name: displayName,
      email: r.email || "",
      phone: r.phone || undefined,
      firstName,
      lastName: lastName || r.company_name || undefined,
      sourceLabel: `ליד: ${label}`,
      leadId: r.id,
      companyName: r.company_name || undefined,
    };
  });
}
