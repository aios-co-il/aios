// Who may sync a CRM table from Ahrefs: a member of the table's organization
// or a super admin. Syncing wipes and rewrites the table's records, so a
// caller from another organization gets the same 404 as an unknown table.
import { tenantUserAccess } from "../_shared/auth/tenant-access.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** Whether the user may sync a table of `tableTenantId`. */
export async function maySyncTable(
  sb: Pick<DbClient, "from" | "rpc">,
  tableTenantId: string | null,
  userId: string,
): Promise<boolean> {
  if (!tableTenantId) {
    return false;
  }
  const access = await tenantUserAccess(sb, tableTenantId, userId);
  return access.member || access.superAdmin;
}
