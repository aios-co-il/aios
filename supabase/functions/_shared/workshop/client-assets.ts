import { clientAssetRows, type ClientForAssets } from "./client-asset-rows.ts";
import { type Db } from "./db.ts";

/**
 * Replaces a project's client assets with the current client's. Passing no client only removes
 * them. Assets the user or Carmen added themselves are never touched.
 */
export async function syncClientAssets(
  db: Db,
  scope: { tenantId: string; itemId: string; clientId: string | null },
  publicUrl: (path: string) => string,
): Promise<{ added: number; error?: string }> {
  const removed = await db
    .from("workshop_assets")
    .delete()
    .eq("item_id", scope.itemId)
    .eq("tenant_id", scope.tenantId)
    .eq("source", "client");
  if (removed.error) {
    return { added: 0, error: removed.error.message };
  }
  if (!scope.clientId) {
    return { added: 0 };
  }
  const loaded = await db
    .from("clients")
    .select(
      "id, name, industry, website, notes, services, folder_links, attachments",
    )
    .eq("id", scope.clientId)
    .eq("tenant_id", scope.tenantId)
    .maybeSingle();
  if (loaded.error) {
    return { added: 0, error: loaded.error.message };
  }
  if (!loaded.data) {
    return { added: 0 };
  }
  const rows = clientAssetRows(
    loaded.data as ClientForAssets,
    { tenantId: scope.tenantId, itemId: scope.itemId },
    publicUrl,
  );
  if (rows.length === 0) {
    return { added: 0 };
  }
  const inserted = await db.from("workshop_assets").insert(rows);
  if (inserted.error) {
    return { added: 0, error: inserted.error.message };
  }
  return { added: rows.length };
}
