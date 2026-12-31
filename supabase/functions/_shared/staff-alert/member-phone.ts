import { isTenantMember } from "../auth/tenant-access.ts";
import { normalizeStaffPhone } from "../staff-whatsapp.ts";
import type { DbClient } from "../supabase-clients.ts";

type Reader = Pick<DbClient, "from">;

/**
 * A member's own WhatsApp phone in this org: the one an org admin set for them, else that of the
 * active campaigner their profile points at. Null for someone outside the org or with no phone; throws when a read
 * fails. Nothing a caller or a model sends can name another phone.
 */
export async function memberOwnPhone(
  db: Reader,
  tenantId: string,
  userId: string,
): Promise<string | null> {
  if (!(await isTenantMember(db, tenantId, userId))) {
    return null;
  }
  const { data, error } = await db
    .from("tenant_member_phones")
    .select("phone")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`member phone: ${error.message}`);
  }
  const phone = data?.phone ?? (await campaignerPhone(db, tenantId, userId));
  return normalizeStaffPhone(phone) || null;
}

/** The phone, as stored, of this org's active campaigner that the user's profile points at. */
export async function campaignerPhone(
  db: Reader,
  tenantId: string,
  userId: string,
): Promise<string | null> {
  const profile = await db
    .from("profiles")
    .select("campaigner_id")
    .eq("id", userId)
    .maybeSingle();
  if (profile.error) {
    throw new Error(`member profile: ${profile.error.message}`);
  }
  if (!profile.data?.campaigner_id) {
    return null;
  }
  const campaigner = await db
    .from("campaigners")
    .select("phone")
    .eq("id", profile.data.campaigner_id)
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .maybeSingle();
  if (campaigner.error) {
    throw new Error(`member campaigner: ${campaigner.error.message}`);
  }
  return campaigner.data?.phone ?? null;
}
