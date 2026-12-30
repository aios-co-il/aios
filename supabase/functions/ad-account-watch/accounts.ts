/**
 * The ad accounts of a scope: those of its active clients' Meta reports. A
 * report switched off counts too: the client is still ours, and an account
 * that stops matters whether or not its report is shown.
 */
import { isRecord } from "../_shared/is-record.ts";
import {
  graphAccountId,
  META_REPORT_TABLE_TYPES,
} from "../_shared/meta-ads/report-account.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { WatchScope } from "./scopes.ts";

export type WatchedAccount = {
  /** `act_<id>`. */
  adAccountId: string;
  /** The client's name; two clients on one account are both named. */
  clientName: string;
  /** The Meta connection stored on the report, if any. */
  integrationId: string | null;
};

/** One entry per ad account. */
export async function loadWatchedAccounts(
  db: Pick<DbClient, "from">,
  scope: Pick<WatchScope, "tenant_id" | "agency_id">,
): Promise<Array<WatchedAccount>> {
  const { data: clients, error } = await db
    .from("clients")
    .select("id, name")
    .eq("tenant_id", scope.tenant_id)
    .eq("agency_id", scope.agency_id)
    .eq("status", "active")
    .order("name");
  if (error) {
    throw new Error(`clients read failed: ${error.message}`);
  }
  if (!clients?.length) {
    return [];
  }
  const { data: tables, error: tablesError } = await db
    .from("crm_tables")
    .select("client_id, integration_settings")
    .eq("tenant_id", scope.tenant_id)
    .in("integration_type", META_REPORT_TABLE_TYPES)
    .in(
      "client_id",
      clients.map((client) => client.id),
    );
  if (tablesError) {
    throw new Error(`report tables read failed: ${tablesError.message}`);
  }

  const accounts = new Map<string, WatchedAccount & { names: Set<string> }>();
  for (const client of clients) {
    for (const table of tables ?? []) {
      const settings = isRecord(table.integration_settings)
        ? table.integration_settings
        : {};
      const adAccountId = graphAccountId(settings.ad_account_id);
      if (table.client_id !== client.id || !adAccountId) {
        continue;
      }
      const account = accounts.get(adAccountId) ?? {
        adAccountId,
        clientName: "",
        integrationId: null,
        names: new Set<string>(),
      };
      account.names.add(client.name.trim());
      account.integrationId ??=
        text(settings.integration_id) ?? text(settings.integrationId);
      accounts.set(adAccountId, account);
    }
  }
  return [...accounts.values()].map(({ names, ...account }) => ({
    ...account,
    clientName: [...names].join(", "),
  }));
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
