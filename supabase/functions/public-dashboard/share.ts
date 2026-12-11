import { toPublicTableSettings } from "../_shared/share-links/public-table-settings.ts";
import type { DashboardDb } from "./http.ts";

/** A crm_tables row of the dashboard's client, as stored. */
export type ClientTable = {
  id: string;
  name: string;
  tenant_id?: string | null;
  client_id?: string | null;
  integration_type: string | null;
  integration_settings?: Record<string, unknown> | null;
  category?: string | null;
};

/** The active share for a token, with its dashboard, client and agency; null when there is none. */
export async function findActiveDashboardShare(
  supabase: DashboardDb,
  shareToken: string,
) {
  const { data: share, error: shareError } = await supabase
    .from("dashboard_shares")
    .select(
      "*, crm_dashboards(*, clients(name, website, tenant_id, meta_ads_url, google_ads_url), agencies(name))",
    )
    .eq("share_token", shareToken)
    .eq("is_active", true)
    .single();
  return shareError || !share ? null : share;
}

/**
 * Every table of the dashboard's client. Deliberately not filtered by tenant:
 * integration tables (Ahrefs / GA / Facebook) may sit under another tenant
 * (e.g. MarketingCaptain) than the client's (e.g. DMM). The active share
 * token already authorizes this view.
 */
export async function loadClientTables(
  supabase: DashboardDb,
  clientId: string | null,
): Promise<Array<ClientTable>> {
  const { data: tables } = await supabase
    .from("crm_tables")
    .select("*")
    .eq("client_id", clientId);
  return tables || [];
}

/** The tables as the public link shows them, settings filtered. */
export function toPublicTables(tables: Array<ClientTable>) {
  return tables.map((t) => ({
    id: t.id,
    name: t.name,
    integration_type: t.integration_type,
    integration_settings: toPublicTableSettings(t.integration_settings),
    category: t.category,
  }));
}
