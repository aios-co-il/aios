import type { TableCall } from "./call.ts";
import { jsonResponse } from "./http.ts";

/** DELETE { table_id }: deletes the table as the caller (RLS decides). */
export async function deleteTable({ req, supabase }: TableCall) {
  const body = await req.json();
  const { table_id } = body;

  if (!table_id) {
    return jsonResponse({ error: "Table ID required" }, 400);
  }

  const { error } = await supabase
    .from("crm_tables")
    .delete()
    .eq("id", table_id);

  if (error) {
    throw error;
  }

  return jsonResponse({ success: true });
}
