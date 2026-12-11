import type { WebhookDb } from "../context.ts";
import type { MappedLeadRecord } from "./mapped-lead.ts";

/** The columns of an existing leads row this function reads. */
export type ExistingLead = {
  id: string;
  tenant_id: string | null;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  sales_person_id?: string | null;
  client_id?: string | null;
  notes?: string | null;
  archived_at?: string | null;
  created_at?: string | null;
  first_created_at?: string | null;
  source?: string | null;
  first_source?: string | null;
};

/** Digits only, with a leading 0 turned into 972. */
function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) {
    return null;
  }
  return phone.replace(/[\s\-().+]/g, "").replace(/^0/, "972");
}

/** The tenant's lead with the same phone, else the same email, or null. */
export async function findDuplicateLead(
  supabase: WebhookDb,
  tenantId: string,
  record: MappedLeadRecord,
): Promise<ExistingLead | null> {
  const normalizedPhone = normalizePhone(record.phone);
  const normalizedEmail = record.email?.trim().toLowerCase() || null;
  let existingLead: ExistingLead | null = null;

  if (normalizedPhone) {
    const { data: leadsByPhone } = await supabase
      .from("leads")
      .select("*")
      .eq("tenant_id", tenantId);
    existingLead =
      (leadsByPhone as Array<ExistingLead> | null)?.find(
        (l) => normalizePhone(l.phone) === normalizedPhone,
      ) || null;
  }

  if (!existingLead && normalizedEmail) {
    const { data: leadByEmail } = await supabase
      .from("leads")
      .select("*")
      .eq("tenant_id", tenantId)
      .ilike("email", normalizedEmail)
      .limit(1)
      .maybeSingle();
    if (leadByEmail) {
      existingLead = leadByEmail as ExistingLead;
    }
  }
  return existingLead;
}
