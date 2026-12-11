import { tenantUserAccess } from "../../_shared/auth/tenant-access.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { jsonResponse } from "../json.ts";
import type { Caller } from "./caller.ts";
import type { SnapshotClient } from "./client.ts";

/**
 * Null when the caller may fetch the client's snapshot: the system, a member
 * of the client's tenant or a super admin. Otherwise the 403 to send.
 */
export async function refuseOutsider(
  supabase: DbClient,
  caller: Caller,
  client: SnapshotClient,
): Promise<Response | null> {
  if (caller.system) {
    return null;
  }
  const access = await tenantUserAccess(supabase, client.tenant_id, caller.id);
  if (access.member || access.superAdmin) {
    return null;
  }
  return jsonResponse({ error: "Forbidden" }, 403);
}
