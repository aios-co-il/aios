import type { DbClient } from "../../_shared/supabase-clients.ts";
import { fieldLabels, fieldTypes } from "./field-labels.ts";

/** Adds the table's missing columns for `selectFields`, after the existing ones. */
export async function ensureFields(
  supabase: DbClient,
  tableId: string,
  selectFields: Array<string>,
): Promise<void> {
  const { data: existingFields } = await supabase
    .from("crm_fields")
    .select("key")
    .eq("table_id", tableId);
  const existingKeys = new Set(
    existingFields?.map((f: { key: string }) => f.key) || [],
  );

  const newFields = selectFields.filter((f) => !existingKeys.has(f));
  if (newFields.length > 0) {
    const fieldsToInsert = newFields.map((key, index) => ({
      table_id: tableId,
      key,
      name: fieldLabels[key] || key,
      type: fieldTypes[key] || "text",
      position: existingKeys.size + index,
      is_required: false,
      is_visible: true,
      config: {},
    }));
    await supabase.from("crm_fields").insert(fieldsToInsert);
  }
}
