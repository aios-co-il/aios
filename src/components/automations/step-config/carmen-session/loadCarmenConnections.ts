import { supabase } from "@/integrations/supabase/client";
import type { CarmenWaConnection } from "./types";

const COLUMNS =
  "id, tenant_id, integration_type, settings, user_id, instance_id, display_name";
const WA_TYPES = ["green_api", "manus_wa", "meta_whatsapp"];

/** Active connections another tenant shared with this one, by grant. */
async function loadSharedConnections(sharedIds: Array<string>) {
  if (sharedIds.length === 0) {
    return [];
  }
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select(COLUMNS)
    .in("id", sharedIds)
    .in("integration_type", WA_TYPES)
    .eq("is_active", true);
  if (error) {
    throw error;
  }
  return data || [];
}

/** Names of the tenants that own the shared connections. */
async function loadOwnerNames(ownerTenantIds: Array<string>) {
  if (ownerTenantIds.length === 0) {
    return new Map<string, string>();
  }
  const { data: owners, error } = await supabase
    .from("tenants")
    .select("id, name")
    .in("id", ownerTenantIds);
  if (error) {
    throw error;
  }
  return new Map((owners || []).map((owner) => [owner.id, owner.name]));
}

/**
 * The tenant's own active WhatsApp connections plus the exact connections
 * another tenant explicitly shared through integration_tenant_access.
 * Credentials never reach the browser; this is only the metadata needed to
 * pin the automation.
 */
export async function loadCarmenConnections(
  tenantId: string | undefined,
): Promise<Array<CarmenWaConnection>> {
  if (!tenantId) {
    return [];
  }
  const [{ data: own, error: ownError }, { data: grants, error: grantsError }] =
    await Promise.all([
      supabase
        .from("tenant_integrations")
        .select(COLUMNS)
        .eq("tenant_id", tenantId)
        .in("integration_type", WA_TYPES)
        .eq("is_active", true),
      supabase
        .from("integration_tenant_access")
        .select("integration_id")
        .eq("accessing_tenant_id", tenantId),
    ]);
  if (ownError) {
    throw ownError;
  }
  if (grantsError) {
    throw grantsError;
  }

  const shared = await loadSharedConnections(
    (grants || []).map((grant) => grant.integration_id),
  );
  const tenantNames = await loadOwnerNames([
    ...new Set(shared.map((connection) => connection.tenant_id)),
  ]);

  return [
    ...(own || []).map((connection) => ({
      ...connection,
      shared_from_tenant_name: null,
    })),
    ...shared.map((connection) => ({
      ...connection,
      shared_from_tenant_name:
        tenantNames.get(connection.tenant_id) || "ארגון אחר",
    })),
  ].sort((a, b) =>
    String(b.integration_type).localeCompare(String(a.integration_type)),
  );
}
