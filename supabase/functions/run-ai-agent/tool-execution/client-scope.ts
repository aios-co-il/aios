import type { DbClient } from "../../_shared/supabase-clients.ts";
import { MANAGER_ROLES } from "../../_shared/carmen/manager-roles.ts";
import { findGroupClients } from "../../_shared/carmen/client-group-audience.ts";

/**
 * Which clients' rows a tool may touch, on top of the tenant guard; null when
 * the caller is not narrowed. `includeUnassigned` keeps rows with no client
 * (a campaigner's own tasks); a client's group and an unidentified caller see
 * only the listed clients' rows.
 */
export type ClientScope = {
  clientIds: Array<string>;
  includeUnassigned: boolean;
  reason: string;
  /** PostgREST `or` filters for tables whose rows follow another rule than client_id. */
  tableFilters?: Record<string, string>;
};

/** The verified caller of one tool call, as executeTool receives it. */
export type ClientScopeCaller = {
  tenantId: string;
  surface?: string | null;
  callerPhone?: string | null;
  callerCampaignerId?: string | null;
  callerRole?: string | null;
  callerManagedAgencyIds?: Array<string> | null;
  waNotify?: { chat_id?: string | null; is_group?: boolean | null } | null;
};

/**
 * The client scope of a tool call, enforced by the tenant guard so an
 * argument (`all_scopes`, another campaigner's name, an agency) cannot widen it:
 * - a caller identified by phone who is a campaigner sees the clients assigned
 *   to them (client_team); a team manager the clients of the agencies they
 *   manage; a manager role is not narrowed;
 * - a WhatsApp caller whose phone matched no staff member sees no client
 *   (Carmen's WhatsApp turns; automation agent runs carry no whatsapp surface);
 * - a turn in a client's WhatsApp group sees only that group's clients, for
 *   every caller, because the client reads the reply (AIO-349).
 * A failed read narrows to no client; it never widens.
 */
export async function loadClientScope(
  db: DbClient,
  caller: ClientScopeCaller,
): Promise<ClientScope | null> {
  const callerScope = await callerClientScope(db, caller);
  const groupScope = await groupClientScope(db, caller);
  return intersectScopes(callerScope, groupScope);
}

/** The narrowing that follows from who the caller is. */
async function callerClientScope(
  db: DbClient,
  caller: ClientScopeCaller,
): Promise<ClientScope | null> {
  if (!caller.callerPhone) {
    return null;
  }
  if (caller.callerRole && MANAGER_ROLES.includes(caller.callerRole)) {
    return null;
  }
  const agencies = caller.callerManagedAgencyIds ?? [];
  if (caller.callerRole === "team_manager" && agencies.length > 0) {
    return {
      clientIds: await readAgencyClients(db, agencies),
      includeUnassigned: true,
      reason: "team_manager_agencies",
    };
  }
  if (caller.callerCampaignerId) {
    return {
      clientIds: await readAssignedClients(db, caller.callerCampaignerId),
      includeUnassigned: true,
      reason: "campaigner_assigned",
    };
  }
  if (caller.callerRole) {
    // A member matched through a shared campaigner row in another tenant: no
    // client of this tenant is assigned to them.
    return { clientIds: [], includeUnassigned: true, reason: "no_assignment" };
  }
  if (caller.surface === "whatsapp") {
    return { clientIds: [], includeUnassigned: false, reason: "unidentified" };
  }
  return null;
}

/** The narrowing that follows from where the turn is: a client's WhatsApp group. */
async function groupClientScope(
  db: DbClient,
  caller: ClientScopeCaller,
): Promise<ClientScope | null> {
  const chatId = caller.waNotify?.chat_id;
  const isGroup =
    caller.waNotify?.is_group === true || !!chatId?.endsWith("@g.us");
  if (caller.surface !== "whatsapp" || !isGroup || !chatId) {
    return null;
  }
  const group = await findGroupClients(db, {
    tenantId: caller.tenantId,
    chatId,
  });
  if (group.status === "none") {
    return null;
  }
  return {
    clientIds:
      group.status === "clients"
        ? group.clients.map((client) => client.id)
        : [],
    includeUnassigned: false,
    reason: "client_group",
  };
}

/** Both narrowings at once: the clients in both, unassigned rows only if both keep them. */
export function intersectScopes(
  a: ClientScope | null,
  b: ClientScope | null,
): ClientScope | null {
  if (!a || !b) {
    return a ?? b;
  }
  return {
    clientIds: a.clientIds.filter((id) => b.clientIds.includes(id)),
    includeUnassigned: a.includeUnassigned && b.includeUnassigned,
    reason: `${a.reason}+${b.reason}`,
  };
}

/** The clients assigned to a campaigner; a failed read is logged and assigns none. */
async function readAssignedClients(
  db: DbClient,
  campaignerId: string,
): Promise<Array<string>> {
  // tenant-scope: a campaigner row belongs to one tenant, so its links are that tenant's.
  const { data, error } = await db
    .from("client_team")
    .select("client_id")
    .eq("campaigner_id", campaignerId);
  if (error) {
    console.error("[client-scope] client_team read failed", error.message);
    return [];
  }
  return (data ?? []).map((row) => row.client_id).filter(Boolean);
}

/**
 * The clients of these agencies; a failed read is logged and returns none.
 * The tenant guard still limits rows to the tenant and the agencies partners
 * share, so a managed partner agency keeps its clients.
 */
async function readAgencyClients(
  db: DbClient,
  agencyIds: Array<string>,
): Promise<Array<string>> {
  // tenant-scope: the caller's managed agency ids; the tenant guard narrows the rows tools read.
  const { data, error } = await db
    .from("clients")
    .select("id")
    .in("agency_id", agencyIds);
  if (error) {
    console.error("[client-scope] agency clients read failed", error.message);
    return [];
  }
  return (data ?? []).map((row) => row.id);
}
