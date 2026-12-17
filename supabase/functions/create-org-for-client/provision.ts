import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export type ClientTenantProvision = {
  id: string;
  source_client_id: string;
  source_tenant_id: string;
  child_tenant_id: string;
  child_client_id: string | null;
};

/** Existing child org for this agency client, if create-org already ran. */
export async function findExistingProvision(
  admin: SupabaseClient,
  sourceClientId: string,
): Promise<ClientTenantProvision | null> {
  const { data, error } = await admin
    .from("client_tenant_provisions")
    .select(
      "id, source_client_id, source_tenant_id, child_tenant_id, child_client_id",
    )
    .eq("source_client_id", sourceClientId)
    .maybeSingle();

  if (error) {
    throw new Error("client_tenant_provisions lookup: " + error.message);
  }
  return data as ClientTenantProvision | null;
}

/** Records the link after the child tenant and optional copied client exist. */
export async function recordProvision(
  admin: SupabaseClient,
  row: {
    source_client_id: string;
    source_tenant_id: string;
    child_tenant_id: string;
    child_client_id: string | null;
    created_by: string;
  },
): Promise<void> {
  const { error } = await admin.from("client_tenant_provisions").insert({
    source_client_id: row.source_client_id,
    source_tenant_id: row.source_tenant_id,
    child_tenant_id: row.child_tenant_id,
    child_client_id: row.child_client_id,
    created_by: row.created_by,
  });

  if (error?.code === "23505") {
    return;
  }
  if (error) {
    throw new Error("client_tenant_provisions insert: " + error.message);
  }
}
