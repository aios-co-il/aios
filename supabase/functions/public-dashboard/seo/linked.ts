import type { DashboardDb } from "../http.ts";
import type { TaggedRecord } from "../table-records.ts";
import { addClientTenants } from "./client-tenants.ts";
import {
  findLinkedTableId,
  readGaRecords,
  readTableRecords,
} from "./linked-records.ts";

/** What the client's SEO table links to, and the GA and GSC rows it reads. */
export type SeoLinked = {
  linkedGscSiteUrl: string | null;
  targetClientId: string | null;
  targetDomain: string | null;
  tenantIds: Array<string>;
  forceRelevant: Array<string>;
  forceIrrelevant: Array<string>;
  gaRecords: Array<Record<string, unknown>>;
  gscRecords: Array<Record<string, unknown>>;
};

/** The dashboard fields the SEO lookup reads. */
export type SeoDashboard = { client_id?: string | null; tenant_id: string };

/**
 * Reads the client's first Ahrefs table's settings, the tenants its agency
 * shares, and the linked GA rows (reusing `allRecords`) and GSC rows. A
 * failure is logged and keeps whatever was read before it.
 */
export async function loadSeoLinked(
  supabase: DashboardDb,
  dashboard: SeoDashboard,
  allRecords: Array<TaggedRecord>,
): Promise<SeoLinked> {
  const linked: SeoLinked = {
    linkedGscSiteUrl: null,
    targetClientId: dashboard.client_id || null,
    targetDomain: null,
    tenantIds: dashboard.tenant_id ? [dashboard.tenant_id] : [],
    forceRelevant: [],
    forceIrrelevant: [],
    gaRecords: [],
    gscRecords: [],
  };
  const clientId = dashboard.client_id;
  if (!clientId) {
    return linked;
  }
  try {
    const settings = await readSeoTableSettings(supabase, clientId);
    linked.linkedGscSiteUrl =
      settings.linkedGscSiteUrl || settings.gsc_site_url || null;
    linked.targetClientId =
      settings.clientId || settings.client_id || clientId || null;
    linked.targetDomain =
      settings.targetDomain ||
      settings.domain ||
      settings.linkedGscSiteUrl ||
      settings.gsc_site_url ||
      null;

    await addClientTenants(supabase, dashboard.tenant_id, linked);

    await readGaRecords(
      supabase,
      clientId,
      settings.linkedGaTableId || null,
      allRecords,
      linked.gaRecords,
    );
    const gscTableId = await findLinkedTableId(supabase, {
      linkedTableId: settings.linkedGscTableId || null,
      integrationType: "google_search_console",
      clientId,
      tenants: linked.tenantIds,
    });
    if (gscTableId) {
      await readTableRecords(supabase, gscTableId, linked.gscRecords);
    }
  } catch (e) {
    console.error("Error resolving SEO GA/GSC linked data:", e);
  }
  return linked;
}

/** The settings keys of an Ahrefs table the lookup reads. */
type SeoTableSettings = {
  linkedGaTableId?: string;
  linkedGscTableId?: string;
  linkedGscSiteUrl?: string;
  gsc_site_url?: string;
  clientId?: string;
  client_id?: string;
  targetDomain?: string;
  domain?: string;
};

/** The settings of the client's first Ahrefs table, or none. */
async function readSeoTableSettings(
  supabase: DashboardDb,
  clientId: string,
): Promise<SeoTableSettings> {
  const { data: seoTables } = await supabase
    .from("crm_tables")
    .select("id, integration_settings, client_id, tenant_id")
    .eq("integration_type", "ahrefs")
    .eq("client_id", clientId)
    .limit(5);
  const seoTable = (seoTables || [])[0] || null;
  return seoTable?.integration_settings || {};
}
