import type { DbClient } from "../../_shared/supabase-clients.ts";
import {
  FB_INSIGHTS_FIELD_KEYS,
  FB_INSIGHTS_FIELD_NAMES,
  FB_INSIGHTS_FIELD_TYPES,
} from "../../_shared/fbInsights.ts";

/**
 * Adds the table's missing insight fields (admin client: the table can be in
 * another tenant than the caller). A failed insert is logged, not fatal.
 */
export async function ensureInsightFields(
  supabaseAdmin: DbClient,
  tableId: string,
): Promise<void> {
  const fieldKeys = FB_INSIGHTS_FIELD_KEYS;
  for (let i = 0; i < fieldKeys.length; i++) {
    const { data: existingField } = await supabaseAdmin
      .from("crm_fields")
      .select("id")
      .eq("table_id", tableId)
      .eq("key", fieldKeys[i])
      .maybeSingle();
    if (existingField) {
      continue;
    }
    const { error: fieldErr } = await supabaseAdmin.from("crm_fields").insert({
      table_id: tableId,
      key: fieldKeys[i],
      name: FB_INSIGHTS_FIELD_NAMES[i],
      type: FB_INSIGHTS_FIELD_TYPES[i],
      position: i,
    });
    if (fieldErr) {
      console.error(
        `[sync-facebook-ecommerce] field insert error for ${fieldKeys[i]}:`,
        fieldErr.message,
      );
    }
  }
}
