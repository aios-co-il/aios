import type { TableCall } from "./call.ts";
import { syncClientCardAfterTableChange } from "./card-sync.ts";
import { forbidden, jsonResponse } from "./http.ts";
import {
  type CampaignerScope,
  getCampaignerScope,
  getSeoClientIds,
  isClientInCampaignerScope,
} from "./scope.ts";
import type { TablePatch } from "./update-data.ts";

const NOT_ALLOWED = "אין לך הרשאה לעדכן את הטבלה הזו";

/** The table fields its scope check reads. */
type ScopedTable = { client_id: string | null; agency_id: string | null };

/**
 * The RLS fallback for a client-link or campaign-state change: applies it
 * with the service role when the caller's scope covers the table and, when
 * linking, the target client.
 */
export async function updateInScope(
  call: TableCall,
  patch: TablePatch,
  updateData: Record<string, unknown>,
): Promise<Response> {
  const admin = call.clients.adminClient();
  const { data: tableRow, error: tableErr } = await admin
    .from("crm_tables")
    .select("id, tenant_id, agency_id, client_id")
    .eq("id", patch.table_id)
    .maybeSingle();
  if (tableErr) {
    throw tableErr;
  }
  if (!tableRow) {
    return jsonResponse({ error: "Table not found" }, 404);
  }

  const scope = await getCampaignerScope(admin, call.userId);
  const seoClientIds = scope ? null : await getSeoClientIds(admin, call.userId);
  if (!scope && !seoClientIds) {
    return forbidden(NOT_ALLOWED);
  }

  const canTouchTable = scope
    ? campaignerCanTouch(tableRow, scope)
    : !tableRow.client_id || !!seoClientIds?.has(tableRow.client_id);
  const newClientId =
    patch.client_id === undefined
      ? tableRow.client_id
      : patch.client_id || null;
  let canTouchTarget = true;
  if (patch.client_id !== undefined && newClientId) {
    canTouchTarget = scope
      ? await isClientInCampaignerScope(admin, newClientId, scope)
      : !!seoClientIds?.has(newClientId);
  }
  if (!canTouchTable || !canTouchTarget) {
    return forbidden(NOT_ALLOWED);
  }

  const { data: linkedTable, error: linkErr } = await admin
    .from("crm_tables")
    .update(withSwitchAuthor(updateData, call.userId))
    .eq("id", patch.table_id)
    .select()
    .single();
  if (linkErr) {
    throw linkErr;
  }

  await syncClientCardAfterTableChange(call.clients.adminClient, linkedTable);
  return jsonResponse({ table: linkedTable });
}

/** A campaigner may touch their clients' and agencies' tables, and unassigned ones. */
function campaignerCanTouch(
  tableRow: ScopedTable,
  scope: CampaignerScope,
): boolean {
  return Boolean(
    (tableRow.client_id && scope.clientIds.has(tableRow.client_id)) ||
    (tableRow.agency_id && scope.agencyIds.has(tableRow.agency_id)) ||
    (!tableRow.client_id && !tableRow.agency_id),
  );
}

/**
 * Names the caller on a campaign-state change: the service role has no
 * auth.uid(), so trigger_record_campaign_active_change takes the user and
 * 'app' from the update, with a fresh changed_at (it stamps its own time).
 */
function withSwitchAuthor(
  updateData: Record<string, unknown>,
  userId: string,
): Record<string, unknown> {
  if (updateData.campaign_active === undefined) {
    return updateData;
  }
  return {
    ...updateData,
    campaign_active_changed_at: new Date().toISOString(),
    campaign_active_changed_by: userId,
    campaign_active_changed_via: "app",
  };
}
