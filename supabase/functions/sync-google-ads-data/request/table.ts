import { googleAdsTableAccount } from "../../_shared/ads-sync/google-customer-id.ts";
import { jsonResponse, type SyncDb } from "../context.ts";

/** The settings JSON of a Google Ads report table, as this sync reads it. */
export type TableSettings = Record<string, unknown> & {
  data_source?: string;
  date_range?: string;
  manager_id?: unknown;
  integrationId?: string;
  integration_id?: string;
  campaign_type?: string;
};

/** A crm_tables row of a Google Ads report. */
export type ReportTable = {
  id: string;
  tenant_id: string;
  client_id: string | null;
  campaign_active?: boolean | null;
  integration_type: string;
  integration_settings: TableSettings | null;
};

/** The table to sync and the Google Ads account it reports on. */
export type SyncTarget = {
  table: ReportTable;
  settings: TableSettings;
  /** The login-customer-id to send: the manager (MCC) when set, else the account. */
  loginCustomerId: string;
  customerId: string;
};

/** Loads the table and checks it is a direct-API Google Ads report with an account, else the response to send. */
export async function loadSyncTarget(
  tableClient: SyncDb,
  tableId: string,
): Promise<SyncTarget | Response> {
  const { data: table, error: tableError } = await tableClient
    .from("crm_tables")
    .select("*")
    .eq("id", tableId)
    .maybeSingle();
  if (tableError || !table) {
    return jsonResponse({ error: "Table not found" }, 404);
  }
  if (table.integration_type !== "google_ads") {
    return jsonResponse({ error: "Table is not a Google Ads table" }, 400);
  }

  const settings: TableSettings = table.integration_settings || {};
  const dataSource = settings.data_source || "direct_api";
  if (dataSource === "make_api" || dataSource === "webhook") {
    return jsonResponse(
      {
        error: "This table uses Make.com for data sync",
        message:
          "טבלה זו משתמשת ב-Make.com לסנכרון נתונים. הגדר Scenario ב-Make.com כדי לסנכרן את הנתונים.",
        data_source: dataSource,
      },
      400,
    );
  }

  // Dashes typed with the id make Google answer INVALID_CUSTOMER_ID (AIO-342).
  const account = googleAdsTableAccount(settings);
  if (!account.customerId) {
    return jsonResponse({ error: "No Google Ads account configured" }, 400);
  }
  return {
    table,
    settings,
    customerId: account.customerId,
    loginCustomerId: account.loginCustomerId ?? account.customerId,
  };
}
