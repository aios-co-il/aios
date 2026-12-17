import { googleAdsTableAccount } from "../../_shared/ads-sync/google-customer-id.ts";
import { jsonResponse, type SyncDb } from "../context.ts";

import type { Tables } from "../../_shared/database.types.ts";
import { readTableSettings, type TableSettings } from "./tableSettings.ts";
export type { TableSettings } from "./tableSettings.ts";

export type ReportTable = Tables<"crm_tables">;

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

  const settings = readTableSettings(table.integration_settings);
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
