import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { LeadContact } from "../form-field-mappings.ts";

/** The last 9 digits of a phone number. */
function phoneTail(phone: string | null): string {
  return (phone || "").replace(/\D/g, "").slice(-9);
}

/** Whether another lead of the tenant has the phone's last 9 digits. */
async function phoneTaken(
  db: DbClient,
  tenantId: string,
  phone: string,
): Promise<boolean> {
  const normalizedPhone = phoneTail(phone);
  if (normalizedPhone.length < 9) {
    return false;
  }
  const { data: existingByPhone } = await db
    .from("leads")
    .select("id, phone")
    .eq("tenant_id", tenantId)
    .not("phone", "is", null);
  return !!existingByPhone?.find((l) => phoneTail(l.phone) === normalizedPhone);
}

/** Whether the tenant already has this lead: by leadgen id in its notes, then phone, then email. */
export async function isDuplicateLead(
  db: DbClient,
  tenantId: string,
  leadgenId: string,
  contact: LeadContact,
): Promise<boolean> {
  const { data: existingByLeadgenId } = await db
    .from("leads")
    .select("id")
    .eq("tenant_id", tenantId)
    .ilike("notes", `%${leadgenId}%`)
    .maybeSingle();
  if (existingByLeadgenId) {
    return true;
  }
  if (contact.phone && (await phoneTaken(db, tenantId, contact.phone))) {
    return true;
  }
  if (contact.email) {
    const { data: existingByEmail } = await db
      .from("leads")
      .select("id")
      .eq("tenant_id", tenantId)
      .ilike("email", contact.email)
      .maybeSingle();
    if (existingByEmail) {
      return true;
    }
  }
  return false;
}
