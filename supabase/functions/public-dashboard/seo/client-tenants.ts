import type { DashboardDb } from "../http.ts";

/** The parts of the SEO lookup this step fills. */
type TenantTarget = {
  targetClientId: string | null;
  tenantIds: Array<string>;
  forceRelevant: Array<string>;
  forceIrrelevant: Array<string>;
};

/**
 * Sets the tenants the SEO data may come from (the dashboard's, the
 * client's, and both sides of its agency's grants) and the client's keyword
 * relevance lists. A failure is logged and leaves the dashboard's tenant.
 */
export async function addClientTenants(
  supabase: DashboardDb,
  dashboardTenantId: string,
  target: TenantTarget,
) {
  const accessibleTenantIds = new Set<string>([dashboardTenantId]);
  try {
    const { data: clientRow } = await supabase
      .from("clients")
      .select("tenant_id, agency_id, seo_keyword_relevance")
      .eq("id", target.targetClientId)
      .maybeSingle();
    if (clientRow?.tenant_id) {
      accessibleTenantIds.add(clientRow.tenant_id);
    }
    if (clientRow?.agency_id) {
      await addAgencyTenants(
        supabase,
        clientRow.agency_id,
        accessibleTenantIds,
      );
    }
    const relevance = clientRow?.seo_keyword_relevance || {};
    target.forceRelevant = asTrimmedList(
      relevance.force_relevant ?? relevance.forceRelevant,
    );
    target.forceIrrelevant = asTrimmedList(
      relevance.force_irrelevant ?? relevance.forceIrrelevant,
    );
  } catch (e) {
    console.error("Error resolving accessible tenants for GSC:", e);
  }
  target.tenantIds = Array.from(accessibleTenantIds);
}

/** Adds every tenant on either side of the agency's access grants. */
async function addAgencyTenants(
  supabase: DashboardDb,
  agencyId: string,
  tenantIds: Set<string>,
) {
  const { data: accessRows } = await supabase
    .from("agency_tenant_access")
    .select("accessing_tenant_id, source_tenant_id")
    .eq("agency_id", agencyId);
  for (const r of accessRows || []) {
    if (r.accessing_tenant_id) {
      tenantIds.add(r.accessing_tenant_id);
    }
    if (r.source_tenant_id) {
      tenantIds.add(r.source_tenant_id);
    }
  }
}

/** The non-empty trimmed strings of a JSON list, or none when it is not a list. */
function asTrimmedList(v: unknown): Array<string> {
  return Array.isArray(v)
    ? v.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
}
