import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/** After a new provision row exists: campaigner access sync (warnings only on failure). */
export async function runProvisionFollowup(
  admin: SupabaseClient,
  sourceClientId: string,
  warnings: Array<string>,
): Promise<void> {
  const { error } = await admin.rpc("sync_child_tenant_campaigner_access", {
    _source_client_id: sourceClientId,
  });
  if (error) {
    warnings.push("campaigner_child_access: " + error.message);
  }
}
