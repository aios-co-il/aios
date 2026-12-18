import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { json } from "./respond.ts";
import type { TaskPayload } from "./task-payload.ts";

/**
 * The tenant an update is scoped to (prevents cross-tenant modification):
 * tenant_id, else tenant_slug. Without either the caller gets 404 for an
 * unknown task or 400 asking for the task's tenant.
 */
export async function resolveUpdateTenant(
  supabase: SupabaseClient,
  payload: TaskPayload,
): Promise<string | Response> {
  let updateTenantId: string | null = payload.tenant_id || null;
  if (!updateTenantId && payload.tenant_slug) {
    const { data: tenantRow } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", payload.tenant_slug)
      .maybeSingle();
    updateTenantId = tenantRow?.id ?? null;
  }
  if (updateTenantId) {
    return updateTenantId;
  }
  // Look up the task's tenant first; require caller to confirm by providing matching tenant
  const { data: existing } = await supabase
    .from("tasks")
    .select("tenant_id")
    .eq("id", payload.task_id)
    .maybeSingle();
  if (!existing) {
    return json({ success: false, error: "Task not found" }, 404);
  }
  return json(
    {
      success: false,
      error:
        "Missing tenant identification. Provide tenant_slug or tenant_id matching the task tenant.",
    },
    400,
  );
}
