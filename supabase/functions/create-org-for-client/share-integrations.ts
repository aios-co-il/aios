import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export type ShareTarget = {
  sourceTenantId: string;
  targetTenantId: string;
  userId: string;
  warnings: Array<string>;
};

/**
 * Grants the new tenant the selected active integrations of the source
 * tenant (LLM only with share_llm) and, with share_llm, its LLM integration.
 */
export async function shareIntegrations(
  admin: SupabaseClient,
  target: ShareTarget,
  selectedIntegrationIds: Array<string>,
  share_llm: boolean,
): Promise<number> {
  const { sourceTenantId, targetTenantId, userId, warnings } = target;
  let sharedIntegrationCount = 0;
  if (selectedIntegrationIds.length) {
    const { data: sourceIntegrations, error: integLoadErr } = await admin
      .from("tenant_integrations")
      .select("id, integration_type")
      .eq("tenant_id", sourceTenantId)
      .eq("is_active", true)
      .in("id", selectedIntegrationIds);

    if (integLoadErr) {
      warnings.push("integrations load: " + integLoadErr.message);
    }

    for (const integ of sourceIntegrations || []) {
      if (integ.integration_type === "llm" && !share_llm) {
        continue;
      }
      const { error: accessErr } = await admin
        .from("integration_tenant_access")
        .upsert(
          {
            integration_id: integ.id,
            accessing_tenant_id: targetTenantId,
            granted_by: userId,
          },
          {
            onConflict: "integration_id,accessing_tenant_id",
            ignoreDuplicates: true,
          },
        );
      if (accessErr) {
        warnings.push(
          `integration access (${integ.integration_type}): ${accessErr.message}`,
        );
      } else {
        sharedIntegrationCount++;
      }
    }
  }

  if (share_llm) {
    const { data: llmIntegration } = await admin
      .from("tenant_integrations")
      .select("id")
      .eq("tenant_id", sourceTenantId)
      .eq("integration_type", "llm")
      .eq("is_active", true)
      .maybeSingle();

    if (llmIntegration?.id) {
      const { error: llmErr } = await admin
        .from("integration_tenant_access")
        .upsert(
          {
            integration_id: llmIntegration.id,
            accessing_tenant_id: targetTenantId,
            granted_by: userId,
          },
          {
            onConflict: "integration_id,accessing_tenant_id",
            ignoreDuplicates: true,
          },
        );
      if (llmErr) {
        warnings.push("integration access (llm): " + llmErr.message);
      } else {
        sharedIntegrationCount++;
      }
    }
  }

  return sharedIntegrationCount;
}
