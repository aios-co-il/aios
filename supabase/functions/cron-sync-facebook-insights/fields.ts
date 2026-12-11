import {
  FB_INSIGHTS_FIELD_KEYS,
  FB_INSIGHTS_FIELD_NAMES,
  FB_INSIGHTS_FIELD_TYPES,
} from "../_shared/fbInsights.ts";
import type { InsightsDb } from "./context.ts";

/**
 * Adds the shared insights fields the table lacks (the manual sync's schema):
 * one read for all keys, one insert for the missing ones.
 */
export async function ensureInsightFields(
  supabase: InsightsDb,
  tableId: string,
): Promise<void> {
  const { data: existingFields } = await supabase
    .from("crm_fields")
    .select("key")
    .eq("table_id", tableId);
  const existingFieldKeys = new Set(
    ((existingFields || []) as Array<{ key: string }>).map((f) => f.key),
  );
  const fieldsToInsert = FB_INSIGHTS_FIELD_KEYS.map((key, i) => ({
    table_id: tableId,
    key,
    name: FB_INSIGHTS_FIELD_NAMES[i],
    type: FB_INSIGHTS_FIELD_TYPES[i],
    position: i,
  })).filter((f) => !existingFieldKeys.has(f.key));
  if (fieldsToInsert.length > 0) {
    await supabase.from("crm_fields").insert(fieldsToInsert);
  }
}
