import type { TableCall } from "./call.ts";
import { syncClientCardAfterTableChange } from "./card-sync.ts";
import { forbidden, jsonResponse } from "./http.ts";
import { updateInScope } from "./scoped-update.ts";
import { buildUpdateData, readTablePatch } from "./update-data.ts";

/**
 * PATCH: updates a table as the caller. When RLS matches no row (crm_tables
 * has no UPDATE policy for campaigners), a client-link or campaign-state
 * change alone may still be applied inside the caller's scope.
 */
export async function updateTable(call: TableCall): Promise<Response> {
  const patch = readTablePatch(await call.req.json());
  if (!patch.table_id) {
    return jsonResponse({ error: "Table ID required" }, 400);
  }

  const updateData = await buildUpdateData(call.supabase, patch);
  const { data: table, error } = await call.supabase
    .from("crm_tables")
    .update(updateData)
    .eq("id", patch.table_id)
    .select()
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (table) {
    await syncClientCardAfterTableChange(call.clients.adminClient, table);
    return jsonResponse({ table });
  }

  const isScopedTableUpdate =
    (patch.client_id !== undefined || patch.campaign_active !== undefined) &&
    patch.name === undefined &&
    patch.slug === undefined &&
    patch.description === undefined &&
    patch.icon === undefined &&
    patch.category === undefined &&
    patch.integration_settings === undefined &&
    patch.agency_id === undefined;
  if (!isScopedTableUpdate) {
    return forbidden("אין לך הרשאה לעדכן את הטבלה הזו");
  }
  return await updateInScope(call, patch, updateData);
}
