// Which tenant's Carmen answers a Meta line. An unshared line's owner tenant
// does. Once a line is shared, only an exact automation pin can claim it, so
// the owner tenant's Manus-pinned Carmen never answers traffic meant for a
// grantee tenant's Meta-pinned Carmen.
import type { DbClient } from "../../_shared/supabase-clients.ts";

export type CarmenTarget = { tenantId: string; userId: string };

/** The tenant and member Carmen answers as, or null when none may answer. */
export async function resolvePinnedCarmenTarget(
  admin: DbClient,
  integrationId: string,
  ownerTenantId: string,
): Promise<CarmenTarget | null> {
  const { data: grants, error: grantsError } = await admin
    .from("integration_tenant_access")
    .select("accessing_tenant_id")
    .eq("integration_id", integrationId);
  if (grantsError) {
    throw grantsError;
  }

  const tenantId =
    (grants ?? []).length > 0
      ? await pinnedTenant(admin, integrationId, [
          ownerTenantId,
          ...(grants ?? []).map((grant) => grant.accessing_tenant_id),
        ])
      : ownerTenantId;
  if (!tenantId) {
    return null;
  }

  const { data: member, error: memberError } = await admin
    .from("tenant_users")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (memberError) {
    throw memberError;
  }
  if (!member?.user_id) {
    return null;
  }
  return { tenantId, userId: member.user_id };
}

/** The one candidate tenant with an active Carmen automation pinned to the line. */
async function pinnedTenant(
  admin: DbClient,
  integrationId: string,
  candidateTenantIds: Array<string>,
): Promise<string | null> {
  // tenant-scope: candidates are the line's owner and its grantee tenants.
  const { data: steps, error: stepsError } = await admin
    .from("automation_flow_steps")
    .select("automation_id,tenant_id")
    .in("tenant_id", candidateTenantIds)
    .eq("step_type", "trigger")
    .eq("action_type", "carmen_whatsapp_session")
    .filter("configuration->>carmen_integration_id", "eq", integrationId);
  if (stepsError) {
    throw stepsError;
  }

  const automationIds = (steps ?? []).map((step) => step.automation_id);
  if (automationIds.length === 0) {
    return null;
  }
  const { data: active, error: activeError } = await admin
    .from("automations")
    .select("id,tenant_id")
    .in("id", automationIds)
    .eq("active", true);
  if (activeError) {
    throw activeError;
  }

  const tenantIds = [
    ...new Set((active ?? []).map((automation) => automation.tenant_id)),
  ];
  if (tenantIds.length !== 1) {
    console.error(
      "Shared Meta integration must have exactly one active pinned Carmen tenant",
      { integrationId, tenantIds },
    );
    return null;
  }
  return tenantIds[0];
}
