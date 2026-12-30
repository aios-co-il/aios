/** Who ad-account-watch already tells about the clients' stopped ad accounts. */
import type { DbClient } from "../../_shared/supabase-clients.ts";

type WatchedClient = {
  id: string;
  tenant_id: string;
  agency_id: string | null;
};

/**
 * The user ids that watch each client's ad accounts, by client id. `clients`
 * are the ones this org's pulse already covers. A failed read returns none: a
 * repeated alert beats a missed one.
 */
export async function loadAccountWatchers(
  db: Pick<DbClient, "from">,
  clients: Array<WatchedClient>,
): Promise<Map<string, Array<string>>> {
  if (!clients.length) {
    return new Map();
  }
  const { data, error } = await db
    // tenant-scope: only the orgs that own these clients, which loadTenantAgencies already limits to this org and the agencies shared with it
    .from("ad_account_watch_scopes")
    .select("tenant_id, agency_id, recipient_user_id")
    .in("tenant_id", [...new Set(clients.map((client) => client.tenant_id))])
    .eq("enabled", true);
  if (error) {
    console.error(
      "[campaign-pulse] account watchers read failed",
      error.message,
    );
    return new Map();
  }
  return new Map(
    clients.map((client) => [
      client.id,
      (data ?? [])
        .filter(
          (scope) =>
            scope.tenant_id === client.tenant_id &&
            scope.agency_id === client.agency_id,
        )
        .map((scope) => scope.recipient_user_id),
    ]),
  );
}
