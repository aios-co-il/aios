// Who may reconnect an existing line: the same rule send-meta-whatsapp-message
// applies before sending from it (owner, an org-visible line, an explicit
// grant, or a super admin).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { type Caller, ConnectRefusal } from "./contract.ts";

/** Refuses with 403 when the caller may not use this line of their tenant. */
export async function assertCanEditLine(
  admin: SupabaseClient,
  lineId: string,
  caller: Caller,
): Promise<void> {
  if (caller.isSuperAdmin) {
    return;
  }
  const { data: line, error } = await admin
    .from("tenant_integrations")
    .select("user_id,connection_visibility")
    .eq("id", lineId)
    .eq("tenant_id", caller.tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!line) {
    // The mapping names a line no longer in the caller's tenant.
    throw new ConnectRefusal(409, "number_connected_to_another_organization");
  }
  if (line.user_id === caller.userId || line.connection_visibility === "org") {
    return;
  }
  const { data: grant, error: grantError } = await admin
    .from("integration_user_permissions")
    .select("integration_id")
    .eq("integration_id", lineId)
    .eq("user_id", caller.userId)
    .maybeSingle();
  if (grantError) {
    throw grantError;
  }
  if (!grant) {
    throw new ConnectRefusal(403, "forbidden");
  }
}
