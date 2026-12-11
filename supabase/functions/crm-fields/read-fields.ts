import type { FieldCall } from "./call.ts";
import { jsonResponse } from "./http.ts";

/** GET: a table's fields in display order. */
export async function readFields({ url, db }: FieldCall): Promise<Response> {
  const tableId = url.searchParams.get("table_id");
  if (!tableId) {
    return jsonResponse({ error: "table_id parameter required" }, 400);
  }
  const { data: fields, error } = await db
    .from("crm_fields")
    .select("*")
    .eq("table_id", tableId)
    .order("position", { ascending: true });
  if (error) {
    throw error;
  }
  return jsonResponse({ fields: fields || [] });
}
