import { memberOwnPhone } from "../staff-alert/member-phone.ts";
import { normalizeStaffPhone } from "../staff-whatsapp.ts";
import type { DbClient } from "../supabase-clients.ts";

type Reader = Pick<DbClient, "from">;

/** The WhatsApp phones of the organization's owners, each once; an owner without one is logged. */
export async function ownerPhones(
  db: Reader,
  tenantId: string,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("role", "owner");
  if (error) {
    throw new Error(`organization owners: ${error.message}`);
  }
  const phones = new Set<string>();
  for (const { user_id: ownerId } of data) {
    const phone =
      (await memberOwnPhone(db, tenantId, ownerId)) ??
      (await phoneInOwnOrg(db, tenantId, ownerId));
    if (phone) {
      phones.add(phone);
    } else {
      console.warn("[client-access] owner has no phone", { tenantId, ownerId });
    }
  }
  return [...phones];
}

/**
 * The phone on the owner's own campaigner card when the card sits in another
 * organization that they own too, as it does for someone who owns several.
 * Only for a member of this organization.
 */
async function phoneInOwnOrg(
  db: Reader,
  tenantId: string,
  ownerId: string,
): Promise<string | null> {
  // tenant-scope: every organization this one user owns; the card must sit in one of them.
  const owned = await db
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", ownerId)
    .eq("role", "owner");
  if (owned.error) {
    throw new Error(`owner organizations: ${owned.error.message}`);
  }
  const tenantIds = owned.data.map((row) => row.tenant_id);
  if (!tenantIds.includes(tenantId)) {
    return null;
  }

  // tenant-scope: one row per auth user; the card it names is checked against their organizations.
  const profile = await db
    .from("profiles")
    .select("campaigner_id")
    .eq("id", ownerId)
    .maybeSingle();
  if (profile.error) {
    throw new Error(`owner profile: ${profile.error.message}`);
  }
  if (!profile.data?.campaigner_id) {
    return null;
  }

  // tenant-scope: the owner's own card, only in an organization they own.
  const card = await db
    .from("campaigners")
    .select("phone")
    .eq("id", profile.data.campaigner_id)
    .in("tenant_id", tenantIds)
    .eq("active", true)
    .maybeSingle();
  if (card.error) {
    throw new Error(`owner card: ${card.error.message}`);
  }
  return normalizeStaffPhone(card.data?.phone) || null;
}
