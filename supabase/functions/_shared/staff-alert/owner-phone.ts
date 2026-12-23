import type { DbClient } from "../supabase-clients.ts";

type PhoneReader = Pick<DbClient, "from">;

/**
 * The phone to alert the org's owner on: their profile phone, else the phone of their campaigner
 * row in this org (where staff phones usually live). Null when neither is set.
 */
export async function ownerAlertPhone(
  db: PhoneReader,
  tenantId: string,
  ownerId: string,
): Promise<string | null> {
  // tenant-scope: the owner's own profile, found through the org's user_roles row.
  const { data: profile, error } = await db
    .from("profiles")
    .select("phone, campaigner_id")
    .eq("id", ownerId)
    .maybeSingle();
  if (error) {
    throw new Error(`owner phone lookup failed: ${error.message}`);
  }
  if (profile?.phone) {
    return profile.phone;
  }
  if (!profile?.campaigner_id) {
    return null;
  }
  const { data: campaigner, error: campaignerError } = await db
    .from("campaigners")
    .select("phone")
    .eq("tenant_id", tenantId)
    .eq("id", profile.campaigner_id)
    .maybeSingle();
  if (campaignerError) {
    throw new Error(
      `owner campaigner phone lookup failed: ${campaignerError.message}`,
    );
  }
  return campaigner?.phone || null;
}
