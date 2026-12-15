import type { SyncDb } from "./context.ts";

/**
 * Merge a patch into crm_tables.integration_settings using the LATEST row,
 * not a stale snapshot from sync start. Without this, a concurrent currency
 * change (e.g. USD) gets wiped when sync finishes and rewrites settings.
 */
export async function patchIntegrationSettings(
  admin: SyncDb,
  tableId: string,
  patch: Record<string, unknown>,
  fallback: Record<string, unknown> = {},
): Promise<void> {
  const { data: fresh } = await admin
    .from("crm_tables")
    .select("integration_settings")
    .eq("id", tableId)
    .maybeSingle();
  const current = (fresh?.integration_settings || fallback || {}) as Record<
    string,
    unknown
  >;
  const { error } = await admin
    .from("crm_tables")
    .update({
      integration_settings: { ...current, ...patch },
    })
    .eq("id", tableId);
  if (error) {
    console.error("[sync-google-ads] settings patch failed:", error.message);
  }
}
