// A signed-in caller may place a call only through a tenant they belong to,
// and only for that tenant's lead or client: the call runs on the tenant's
// Maskyoo account and is logged with the service role.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { refuseUnlessTenantMember } from "../_shared/auth/tenant-member-gate.ts";
import { recordsInTenant } from "../_shared/auth/tenant-records.ts";
import type { CallParties } from "./call-log.ts";
import { corsHeaders, json } from "./http.ts";

/** A 403 for a caller outside the tenant or a lead/client of another tenant, else null. */
export async function refuseOutsideTenant(
  supabase: SupabaseClient,
  parties: CallParties,
): Promise<Response | null> {
  const refused = await refuseUnlessTenantMember(
    supabase,
    parties.tenant_id,
    parties.caller_user_id,
    corsHeaders,
  );
  if (refused) {
    return refused;
  }
  if (!(await recordsInTenant(supabase, parties.tenant_id, parties))) {
    console.warn("[make-maskyoo-call] refused: record outside tenant");
    return json({ error: "Forbidden" }, 403);
  }
  return null;
}
