// The optional parts of a copy: the source's contacts, team and credentials,
// each re-pointed at the new client (and its tenant where the table has one).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

type PartKey = "contacts" | "team" | "credentials";

/** Each part's table, and whether its rows carry tenant_id. */
const PARTS: Record<PartKey, { table: string; withTenant: boolean }> = {
  contacts: { table: "client_contacts", withTenant: true },
  team: { table: "client_team", withTenant: false },
  credentials: { table: "client_credentials", withTenant: true },
};

/** The new client the parts are copied to. */
export interface CopyTarget {
  sourceId: string;
  newClientId: string;
  newTenantId: string;
}

/**
 * The source client's rows of one part, the copied columns only. Each read
 * names its table, so the tenant-scope guard sees it.
 */
async function readPart(
  admin: SupabaseClient,
  key: PartKey,
  sourceId: string,
): Promise<Array<Record<string, unknown>> | null> {
  if (key === "contacts") {
    const { data } = await admin
      .from("client_contacts")
      .select("contact_name, email, phone, role, is_primary")
      .eq("client_id", sourceId);
    return data;
  }
  if (key === "team") {
    const { data } = await admin
      .from("client_team")
      .select(
        "campaigner_id, role_on_account, allocation_percent, campaigner_payment, start_date, end_date, notes",
      )
      .eq("client_id", sourceId);
    return data;
  }
  const { data } = await admin
    .from("client_credentials")
    .select("service_name, username, password, url, notes")
    .eq("client_id", sourceId);
  return data;
}

/** Copies one part's rows; returns how many were copied, or null when none or the insert failed. */
async function copyPart(
  admin: SupabaseClient,
  key: PartKey,
  target: CopyTarget,
): Promise<number | null> {
  const data = await readPart(admin, key, target.sourceId);
  if (!data || data.length === 0) {
    return null;
  }
  const { table, withTenant } = PARTS[key];
  const rows = data.map((row) =>
    withTenant
      ? { ...row, client_id: target.newClientId, tenant_id: target.newTenantId }
      : { ...row, client_id: target.newClientId },
  );
  const { error } = await admin.from(table).insert(rows);
  return error ? null : rows.length;
}

/** Copies the chosen parts in order and returns how many rows each copied. */
export async function copyParts(
  admin: SupabaseClient,
  target: CopyTarget,
  chosen: Partial<Record<PartKey, boolean>>,
): Promise<Record<string, number>> {
  const stats: Record<string, number> = {};
  for (const key of ["contacts", "team", "credentials"] as const) {
    if (!chosen[key]) {
      continue;
    }
    const copied = await copyPart(admin, key, target);
    if (copied !== null) {
      stats[key] = copied;
    }
  }
  return stats;
}
