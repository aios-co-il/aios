// The client's managers: the tenant's owners, agency owners and super admins,
// plus team managers who manage the client's agency; one recipient per phone.
import type { ClientRow, Recipient, WorkerClient } from "./client-row.ts";

/** User ids of the managers of one tenant's client in one agency. */
async function managerUserIds(
  supabase: WorkerClient,
  tenantId: string,
  agencyId: string,
): Promise<Set<string>> {
  const [
    { data: roleRows, error: rolesError },
    { data: managedRows, error: managedError },
  ] = await Promise.all([
    supabase
      .from("user_roles")
      .select("user_id, role")
      .eq("tenant_id", tenantId)
      .in("role", ["owner", "agency_owner", "super_admin"]),
    supabase
      .from("user_managed_agencies")
      .select("user_id")
      .eq("agency_id", agencyId),
  ]);
  if (rolesError) {
    throw rolesError;
  }
  if (managedError) {
    throw managedError;
  }

  const ids = new Set<string>();
  for (const row of roleRows || []) {
    ids.add(String(row.user_id));
  }

  const { data: teamManagerRoles, error: teamManagerError } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("role", "team_manager");
  if (teamManagerError) {
    throw teamManagerError;
  }
  const managedUserIds = new Set(
    (managedRows || []).map((row) => String(row.user_id)),
  );
  for (const row of teamManagerRoles || []) {
    const userId = String(row.user_id);
    if (managedUserIds.has(userId)) {
      ids.add(userId);
    }
  }
  return ids;
}

/** The managers' profiles with a phone, deduplicated by phone. */
export async function getManagers(
  supabase: WorkerClient,
  client: ClientRow,
): Promise<Array<Recipient>> {
  if (!client.tenant_id) {
    return [];
  }
  const ids = await managerUserIds(
    supabase,
    client.tenant_id,
    client.agency_id,
  );
  if (!ids.size) {
    return [];
  }

  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, full_name, phone")
    .in("id", [...ids]);
  if (profilesError) {
    throw profilesError;
  }

  const recipients: Array<Recipient> = [];
  const seenPhones = new Set<string>();
  for (const profile of profiles || []) {
    const phone = String(profile.phone || "").trim();
    if (!phone || seenPhones.has(phone)) {
      continue;
    }
    seenPhones.add(phone);
    recipients.push({
      id: profile.id,
      full_name: String(profile.full_name || ""),
      phone,
    });
  }
  return recipients;
}
