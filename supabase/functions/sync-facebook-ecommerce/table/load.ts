import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Tables } from "../../_shared/database.types.ts";
import { asRecord, getText, getString } from "../../_shared/provider-json.ts";
import { json } from "../responses.ts";

/**
 * The Facebook Ecommerce table with its ad account, or the error response:
 * 404 when the reader cannot see it, 400 for another table type or no ad
 * account.
 */
export async function loadEcommerceTable(
  readClient: DbClient,
  tableId: string,
): Promise<
  | {
      table: Tables<"crm_tables">;
      settings: ReturnType<typeof asRecord>;
      adAccountId: string;
      dateRange: string;
    }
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
  const settings = asRecord(table.integration_settings);
  const rawAdAccountId = getText(settings, "ad_account_id");
  const adAccountId =
    rawAdAccountId && !String(rawAdAccountId).startsWith("act_")
      ? `act_${rawAdAccountId}`
      : rawAdAccountId;
  if (!adAccountId) {
    return { response: json({ error: "No ad account configured" }, 400) };
  }
  const dateRange = getString(settings, "date_range") || "last_30_days";
  return { table, settings, adAccountId, dateRange };
}
