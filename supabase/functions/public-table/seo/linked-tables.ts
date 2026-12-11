import type { ShareDb } from "../http.ts";

/** A GA or GSC table the SEO report draws on. */
export type LinkedTable = {
  id: string;
  name: string;
  integration_settings: { siteUrl?: string } | null;
} | null;

/**
 * The SEO report's GA and GSC tables: the ones its settings link, else the
 * client's first table of each type in the accessible tenants.
 */
export async function loadLinkedTables(
  supabase: ShareDb,
  tenants: Array<string>,
  targetClientId: string | null,
  linkedGaTableId: string | null,
  linkedGscTableId: string | null,
): Promise<{ gaTable: LinkedTable; gscTable: LinkedTable }> {
  let gaTable: LinkedTable = null;
  let gscTable: LinkedTable = null;
  try {
    gaTable = await loadLinkedTable(
      supabase,
      tenants,
      targetClientId,
      linkedGaTableId,
      "google_analytics",
    );
  } catch (e) {
    console.error("Error resolving GA table:", e);
  }
  try {
    gscTable = await loadLinkedTable(
      supabase,
      tenants,
      targetClientId,
      linkedGscTableId,
      "google_search_console",
    );
  } catch (e) {
    console.error("Error resolving GSC table:", e);
  }
  return { gaTable, gscTable };
}

/** The linked table by id, else the client's first table of the integration type. */
async function loadLinkedTable(
  supabase: ShareDb,
  tenants: Array<string>,
  targetClientId: string | null,
  linkedTableId: string | null,
  integrationType: "google_analytics" | "google_search_console",
): Promise<LinkedTable> {
  if (linkedTableId) {
    const { data } = await supabase
      .from("crm_tables")
      .select("id, name, integration_settings")
      .eq("id", linkedTableId)
      .maybeSingle();
    return data || null;
  }
  if (targetClientId) {
    const { data } = await supabase
      .from("crm_tables")
      .select("id, name, integration_settings")
      .in("tenant_id", tenants)
      .eq("integration_type", integrationType)
      .eq("client_id", targetClientId)
      .limit(1);
    return data?.[0] || null;
  }
  return null;
}
