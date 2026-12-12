/* eslint-disable @typescript-eslint/no-explicit-any */
import { json } from "../responses.ts";

/**
 * The Facebook Ecommerce table with its ad account, or the error response:
 * 404 when the reader cannot see it, 400 for another table type or no ad
 * account.
 */
export async function loadEcommerceTable(
  readClient: any,
  tableId: string,
): Promise<
  | { table: any; settings: any; adAccountId: string; dateRange: string }
  | { response: Response }
> {
  const { data: table, error: tableError } = await readClient
    .from("crm_tables")
    .select("*")
    .eq("id", tableId)
    .maybeSingle();
  if (tableError || !table) {
    console.error("Table lookup error:", tableError, "table_id:", tableId);
    return { response: json({ error: "Table not found" }, 404) };
  }
  if (table.integration_type !== "facebook_ecommerce") {
    return {
      response: json({ error: "Table is not a Facebook Ecommerce table" }, 400),
    };
  }
  const settings = table.integration_settings || {};
  const rawAdAccountId = settings.ad_account_id;
  const adAccountId =
    rawAdAccountId && !String(rawAdAccountId).startsWith("act_")
      ? `act_${rawAdAccountId}`
      : rawAdAccountId;
  if (!adAccountId) {
    return { response: json({ error: "No ad account configured" }, 400) };
  }
  const dateRange = settings.date_range || "last_30_days";
  return { table, settings, adAccountId, dateRange };
}
