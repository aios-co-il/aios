import { loadCarmenAgent } from "../_shared/carmen/load-carmen-agent.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

/**
 * Clones the source tenant's Carmen (when asked) and the selected active
 * automations into the new tenant through clone-entity-to-tenant, as the
 * caller.
 */
export async function cloneIntoTenant(
  admin: SupabaseClient,
  env: { supabaseUrl: string; token: string },
  tenants: { sourceTenantId: string; targetTenantId: string },
  options: {
    clone_carmen: boolean;
    selectedAutomationIds: Array<string>;
    warnings: Array<string>;
  },
  // deno-lint-ignore no-explicit-any
): Promise<Array<any>> {
  const { supabaseUrl, token } = env;
  const { sourceTenantId, targetTenantId } = tenants;
  const { clone_carmen, selectedAutomationIds, warnings } = options;
  const cloneResults: Array<any> = [];
  if (clone_carmen) {
    const sourceAgent = await loadCarmenAgent(serviceClient(), sourceTenantId, {
      activeOnly: false,
    });

    if (sourceAgent) {
      const cloneRes = await fetch(
        `${supabaseUrl}/functions/v1/clone-entity-to-tenant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            entity_type: "agent",
            entity_id: sourceAgent.id,
            target_tenant_ids: [targetTenantId],
          }),
        },
      );
      const cloneData = await cloneRes.json().catch(() => ({}));
      cloneResults.push({ type: "agent", ...cloneData });
    }
  }

  if (selectedAutomationIds.length) {
    const { data: automations, error: automationsErr } = await admin
      .from("automations")
      .select("id")
      .eq("tenant_id", sourceTenantId)
      .eq("active", true)
      .in("id", selectedAutomationIds);

    if (automationsErr) {
      warnings.push("automations load: " + automationsErr.message);
    }

    for (const aut of automations || []) {
      const res = await fetch(
        `${supabaseUrl}/functions/v1/clone-entity-to-tenant`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            entity_type: "automation",
            entity_id: aut.id,
            target_tenant_ids: [targetTenantId],
          }),
        },
      );
      const d = await res.json().catch(() => ({}));
      cloneResults.push({ type: "automation", id: aut.id, ...d });
    }
  }

  return cloneResults;
}
