import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import type { ClientTenantProvision } from "./provision.ts";
import { json } from "./respond.ts";

/** Responds when this agency client already has a provisioned child tenant. */
export async function returnExistingProvision(
  admin: SupabaseClient,
  provision: ClientTenantProvision,
  warnings: Array<string>,
) {
  const { data: tenant, error } = await admin
    .from("tenants")
    .select("id, name, slug")
    .eq("id", provision.child_tenant_id)
    .maybeSingle();

  if (error || !tenant) {
    return json({ error: "Provisioned tenant not found" }, 404);
  }

  warnings.push("ארגון ללקוח כבר קיים — מוחזר הארגון הקיים (ללא יצירה חוזרת).");

  return json({
    success: true,
    already_provisioned: true,
    tenant,
    owner_status: "existing_user",
    copied_client_id: provision.child_client_id,
    shared: {
      integrations: 0,
      pages: 0,
      sites: 0,
      tables: 0,
      automations: 0,
    },
    clone_results: [],
    warnings,
  });
}
