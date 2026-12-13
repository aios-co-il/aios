// A signed-in caller may dispatch only for a tenant they belong to, and only
// for that tenant's client or lead. Service-key calls name their tenant.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { recordsInTenant } from "../_shared/auth/tenant-records.ts";
import type { Caller } from "./caller.ts";
import { corsHeaders, json } from "./http.ts";

/** A 403 for a user outside the tenant or a client/lead of another tenant, else null. */
export async function refuseOutsideTenant(
  admin: SupabaseClient,
  caller: Caller & { tenantId: string },
  body: { client_id?: unknown; lead_id?: unknown },
): Promise<Response | null> {
  if (caller.isService || !caller.userId) {
    return null;
  }
  const refused = await refuseUnlessTenantMember(
    admin,
    caller.tenantId,
    caller.userId,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }
  if (!(await recordsInTenant(admin, caller.tenantId, body))) {
    console.warn("[dispatch-meeting-bot] refused: record outside tenant");
    return json({ error: "Forbidden" }, 403);
  }
  return null;
}
