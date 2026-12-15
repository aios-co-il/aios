import type { ShareDb } from "../http.ts";

/** The report client's details and the tenants whose SEO data the share may read. */
export type SeoClientContext = {
  accessibleTenantIds: Set<string>;
  clientName: string | null;
  clientWebsite: string | null;
  seoForceRelevant: Array<string>;
  seoForceIrrelevant: Array<string>;
};

/**
 * Reads the client and the tenants its agency shares with. A failure is
 * logged and leaves whatever was read so far; the table's tenant is always in.
 */
export async function loadSeoClientContext(
  supabase: ShareDb,
  tableTenantId: string,
  targetClientId: string | null,
): Promise<SeoClientContext> {
  const context: SeoClientContext = {
    accessibleTenantIds: new Set<string>([tableTenantId]),
    clientName: null,
    clientWebsite: null,
    seoForceRelevant: [],
    seoForceIrrelevant: [],
  };
  if (!targetClientId) {
    return context;
  }
  try {
    const { data: clientRow } = await supabase
      .from("clients")
      .select("tenant_id, agency_id, name, website, seo_keyword_relevance")
      .eq("id", targetClientId)
      .maybeSingle();
    if (clientRow?.tenant_id) {
      context.accessibleTenantIds.add(clientRow.tenant_id);
    }
    const clientAgencyId = clientRow?.agency_id || null;
    context.clientName = clientRow?.name || null;
    context.clientWebsite = clientRow?.website || null;
    const relevance = clientRow?.seo_keyword_relevance || {};
    context.seoForceRelevant = asTrimmedList(
      relevance.force_relevant ?? relevance.forceRelevant,
    );
    context.seoForceIrrelevant = asTrimmedList(
      relevance.force_irrelevant ?? relevance.forceIrrelevant,
    );
    if (clientAgencyId) {
      await addAgencyTenants(supabase, clientAgencyId, context);
    }
  } catch (e) {
    console.error("Error resolving accessible tenants:", e);
  }
  return context;
}

/** Adds every tenant on either side of the agency's access grants. */
async function addAgencyTenants(
  supabase: ShareDb,
  agencyId: string,
  context: SeoClientContext,
) {
  const { data: accessRows } = await supabase
    .from("agency_tenant_access")
    .select("accessing_tenant_id, source_tenant_id")
    .eq("agency_id", agencyId);
  for (const r of accessRows || []) {
    if (r.accessing_tenant_id) {
      context.accessibleTenantIds.add(r.accessing_tenant_id);
    }
    if (r.source_tenant_id) {
      context.accessibleTenantIds.add(r.source_tenant_id);
    }
  }
}

/** The non-empty trimmed strings of a JSON list, or none when it is not a list. */
function asTrimmedList(v: unknown): Array<string> {
  return Array.isArray(v)
    ? v.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
}
