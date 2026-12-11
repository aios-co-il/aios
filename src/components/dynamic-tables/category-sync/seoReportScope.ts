/* eslint-disable @typescript-eslint/no-explicit-any -- untyped ahrefs_reports rows */
import { supabase } from "@/integrations/supabase/client";
import { buildSeoReportTenantIds, pickSeoSyncDomain } from "@/lib/seoDomain";
import type { CategoryTable } from "./types";

/** Strips protocol, www and path from a domain. */
export function normalizeDomain(value?: string): string {
  return String(value || "")
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/.*$/, "");
}

/** The tenants whose ahrefs_reports a client's SEO table may read. */
async function resolveReportTenantIds(
  clientId: string,
  tableTenantId?: string | null,
): Promise<Array<string>> {
  const { data: client } = await supabase
    .from("clients")
    .select("tenant_id, agency_id")
    .eq("id", clientId)
    .maybeSingle();

  let agencyRows: Array<{
    accessing_tenant_id?: string | null;
    source_tenant_id?: string | null;
  }> = [];
  if (client?.agency_id) {
    const { data } = await supabase
      .from("agency_tenant_access")
      .select("accessing_tenant_id, source_tenant_id")
      .eq("agency_id", client.agency_id);
    agencyRows = data || [];
  }

  return buildSeoReportTenantIds(
    client,
    agencyRows,
    tableTenantId ? [tableTenantId] : [],
  );
}

/** The client's ahrefs_reports, newest first, limited to the report tenants. */
export function ahrefsReportsForClient(
  clientId: string,
  tenantIds: Array<string>,
  columns = "*",
) {
  let q = supabase
    .from("ahrefs_reports" as any)
    .select(columns)
    .eq("client_id", clientId)
    .order("report_date", { ascending: false });
  if (tenantIds.length === 1) {
    q = q.eq("tenant_id", tenantIds[0]);
  } else if (tenantIds.length > 1) {
    q = q.in("tenant_id", tenantIds);
  }
  return q;
}

/** The client, report tenants and domain an SEO report table syncs. */
export interface SeoSyncScope {
  settings: any;
  clientId: string;
  reportTenantIds: Array<string>;
  domain: string;
}

/**
 * Resolves the client, report tenants and domain of an SEO report table;
 * throws when the table has no client or tenant scope.
 */
export async function loadSeoSyncScope(
  t: CategoryTable,
  latestColumns: string,
): Promise<SeoSyncScope> {
  const settings = t.integration_settings || {};
  const clientId = settings.clientId || settings.client_id || t.client_id;
  if (!clientId || !t.tenant_id) {
    throw new Error("Missing SEO report scope");
  }
  const reportTenantIds = await resolveReportTenantIds(clientId, t.tenant_id);
  if (reportTenantIds.length === 0) {
    throw new Error("Missing SEO report tenant scope");
  }
  const { data: clientRow } = await supabase
    .from("clients")
    .select("website, ahrefs_domain")
    .eq("id", clientId)
    .maybeSingle();
  const { data: latestReportRow } = await ahrefsReportsForClient(
    clientId,
    reportTenantIds,
    latestColumns,
  ).limit(1);
  const { domain } = pickSeoSyncDomain({
    settings,
    client: clientRow,
    tableName: t.name,
    latestReportDomain: (latestReportRow as any)?.domain,
  });
  return { settings, clientId, reportTenantIds, domain };
}
