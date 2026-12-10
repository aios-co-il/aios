import type { DbClient } from "../../_shared/supabase-clients.ts";
import { tenantGuardedClient, type TenantGuardScope } from "./tenant-guard.ts";
import type { ClientScope } from "./client-scope.ts";

/** How long one isolate reuses a tenant's shares before reading them again. */
const SCOPE_TTL_MS = 60_000;

const scopes = new Map<string, { scope: TenantGuardScope; at: number }>();

/**
 * The client a tool gets: `db` narrowed to the caller's tenant and what
 * partners share with it, and to the caller's clients when `clients` is set.
 * CARMEN_TENANT_GUARD=off returns `db` unchanged, a kill switch for a tool the
 * guard breaks (logged on every call), which lifts the client scope too.
 */
export async function guardedToolClient(
  db: DbClient,
  tenantId: string,
  clients: ClientScope | null = null,
): Promise<DbClient> {
  if (Deno.env.get("CARMEN_TENANT_GUARD") === "off") {
    console.warn("[tenant-guard] off (CARMEN_TENANT_GUARD=off)");
    return db;
  }
  const scope = await loadTenantGuardScope(db, tenantId);
  return tenantGuardedClient(db, { ...scope, clients });
}

/** The agencies partners share with `tenantId` and their clients; a failed read throws, never widens. */
export async function loadTenantGuardScope(
  db: DbClient,
  tenantId: string,
): Promise<TenantGuardScope> {
  const cached = scopes.get(tenantId);
  if (cached && Date.now() - cached.at < SCOPE_TTL_MS) {
    return cached.scope;
  }

  const sharedAgencies = await readSharedAgencies(db, tenantId);
  const sharedClients = await readSharedClients(db, sharedAgencies);
  const scope = { tenantId, sharedAgencies, sharedClients };
  scopes.set(tenantId, { scope, at: Date.now() });
  return scope;
}

/** Agencies of other tenants shared with `tenantId` (agency_tenant_access). */
async function readSharedAgencies(
  db: DbClient,
  tenantId: string,
): Promise<TenantGuardScope["sharedAgencies"]> {
  const { data, error } = await db
    .from("agency_tenant_access")
    .select("source_tenant_id, agency_id")
    .eq("accessing_tenant_id", tenantId);
  if (error) {
    throw new Error(`tenant guard: agency_tenant_access: ${error.message}`);
  }
  return (data ?? [])
    .filter((row) => row.source_tenant_id && row.agency_id)
    .filter((row) => row.source_tenant_id !== tenantId)
    .map((row) => ({
      sourceTenantId: row.source_tenant_id,
      agencyId: row.agency_id,
    }));
}

/** Clients of the shared agencies, each under its own tenant. */
async function readSharedClients(
  db: DbClient,
  sharedAgencies: TenantGuardScope["sharedAgencies"],
): Promise<TenantGuardScope["sharedClients"]> {
  if (!sharedAgencies.length) {
    return [];
  }
  // tenant-scope: shared agency ids only, each row checked against its share's source tenant below.
  const { data, error } = await db
    .from("clients")
    .select("id, tenant_id, agency_id")
    .in(
      "agency_id",
      sharedAgencies.map((share) => share.agencyId),
    );
  if (error) {
    throw new Error(`tenant guard: shared clients: ${error.message}`);
  }
  return (data ?? [])
    .filter((client) =>
      sharedAgencies.some(
        (share) =>
          share.agencyId === client.agency_id &&
          share.sourceTenantId === client.tenant_id,
      ),
    )
    .map((client) => ({
      sourceTenantId: client.tenant_id,
      clientId: client.id,
    }));
}
