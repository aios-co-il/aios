/**
 * ad-preview's database reads. The signed-in path reads the table as the
 * caller, so the report page's own RLS decides access; the share path reads
 * it through an active share link with the service role, keyed by the share's
 * tenant. The dashboard share path reads the share's dashboard in the share's
 * tenant and accepts only a table of that dashboard's client. Every later
 * service-role read filters by the resolved table's trusted tenant.
 */
import { resolveMetaReportToken } from "../_shared/meta-report-token.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { AdPreviewStore, ReportTable } from "./handler.ts";

const TABLE_COLUMNS = "id, tenant_id, integration_type, integration_settings";

type TableRow = {
  id: string;
  tenant_id: string;
  integration_type: string | null;
  integration_settings: unknown;
};

/** The store over the service-role client and the caller's own client. */
export function adPreviewStore(
  service: Pick<DbClient, "from">,
  caller: Pick<DbClient, "from">,
): AdPreviewStore {
  return {
    async tableForUser(tableId) {
      const { data, error } = await caller
        .from("crm_tables")
        .select(TABLE_COLUMNS)
        .eq("id", tableId)
        .maybeSingle();
      if (error) {
        throw new Error(`crm_tables read as caller failed: ${error.message}`);
      }
      return data ? reportTableOf(data) : null;
    },

    async tableForShare(shareToken) {
      const { data: share, error } = await service
        .from("table_shares")
        .select("table_id, tenant_id")
        .eq("share_token", shareToken)
        .eq("is_active", true)
        .maybeSingle();
      if (error) {
        throw new Error(`table_shares lookup failed: ${error.message}`);
      }
      if (!share) {
        return null;
      }
      const { data, error: tableError } = await service
        .from("crm_tables")
        .select(TABLE_COLUMNS)
        .eq("id", share.table_id)
        .eq("tenant_id", share.tenant_id)
        .maybeSingle();
      if (tableError) {
        throw new Error(`crm_tables lookup failed: ${tableError.message}`);
      }
      return data ? reportTableOf(data) : null;
    },

    async tableForDashboardShare(shareToken, tableId) {
      const clientId = await dashboardShareClientId(service, shareToken);
      if (!clientId) {
        return null;
      }
      // The tables public-dashboard serves for this link: its client's, read
      // without a tenant filter because an integration table can be created
      // under another tenant than the client's. The client id comes from the
      // share's tenant-scoped dashboard, and every later read is keyed by the
      // table's own tenant.
      const { data, error } = await service
        .from("crm_tables")
        .select(TABLE_COLUMNS)
        .eq("id", tableId)
        .eq("client_id", clientId)
        .maybeSingle();
      if (error) {
        throw new Error(`crm_tables dashboard lookup failed: ${error.message}`);
      }
      return data ? reportTableOf(data) : null;
    },

    async hasAdRow(table, adId) {
      const { data, error } = await service
        .from("crm_records")
        .select("id")
        .eq("tenant_id", table.tenantId)
        .eq("table_id", table.id)
        .eq("data->>entity_level", "ad")
        .eq("data->>ad_id", adId)
        .limit(1);
      if (error) {
        throw new Error(`crm_records ad lookup failed: ${error.message}`);
      }
      return (data ?? []).length > 0;
    },

    metaToken(table) {
      return resolveMetaReportToken(service, {
        tenantId: table.tenantId,
        integrationId: table.integrationId,
      });
    },
  };
}

/**
 * The client of an active dashboard share link's dashboard, read within the
 * share's tenant as public-dashboard gates it; null for an unknown or
 * inactive link or a dashboard without a client.
 */
async function dashboardShareClientId(
  service: Pick<DbClient, "from">,
  shareToken: string,
): Promise<string | null> {
  const { data: share, error } = await service
    .from("dashboard_shares")
    .select("dashboard_id, tenant_id")
    .eq("share_token", shareToken)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`dashboard_shares lookup failed: ${error.message}`);
  }
  if (!share) {
    return null;
  }

  const { data: dashboard, error: dashboardError } = await service
    .from("crm_dashboards")
    .select("client_id")
    .eq("id", share.dashboard_id)
    .eq("tenant_id", share.tenant_id)
    .maybeSingle();
  if (dashboardError) {
    throw new Error(`crm_dashboards lookup failed: ${dashboardError.message}`);
  }
  return dashboard?.client_id ?? null;
}

/** The table with the Meta connection its sync uses, read as fb-campaign-monitor reads it. */
function reportTableOf(row: TableRow): ReportTable {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    integrationType: row.integration_type,
    integrationId:
      settingOf(row.integration_settings, "integration_id") ||
      settingOf(row.integration_settings, "integrationId"),
  };
}

/** A non-empty string setting of integration_settings, or null. */
function settingOf(settings: unknown, key: string): string | null {
  if (!settings || typeof settings !== "object" || !(key in settings)) {
    return null;
  }
  const value: unknown = Reflect.get(settings, key);
  return typeof value === "string" && value ? value : null;
}
