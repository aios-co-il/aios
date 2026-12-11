/**
 * Who a report belongs to when the sender does not say: the tenant and the
 * client of an earlier report for the same domain, else (tenant only) the
 * marketingcaptain tenant, else the first tenant. Only the service role
 * reaches this (caller-gate.ts).
 */
import type { Db } from "../db.ts";

/** The tenant for a report without one, or null. */
export async function resolveTenantId(
  supabase: Db,
  domain: string,
): Promise<string | null> {
  const { data: existingReports } = await supabase
    .from("ahrefs_reports")
    .select("tenant_id")
    .eq("domain", domain)
    .not("tenant_id", "is", null)
    .limit(1);
  if (
    existingReports &&
    existingReports.length > 0 &&
    existingReports[0].tenant_id
  ) {
    return existingReports[0].tenant_id;
  }
  const { data: mcTenant } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", "marketingcaptain")
    .limit(1)
    .single();
  if (mcTenant?.id) {
    return mcTenant.id;
  }
  const { data: tenants } = await supabase
    .from("tenants")
    .select("id")
    .limit(1)
    .single();
  return tenants?.id ? tenants.id : null;
}

/** The client of an earlier report for this domain, or null. */
export async function previousClientId(
  supabase: Db,
  domain: string,
): Promise<string | null> {
  const { data: prevReports } = await supabase
    .from("ahrefs_reports")
    .select("client_id")
    .eq("domain", domain)
    .not("client_id", "is", null)
    .limit(1);
  if (prevReports && prevReports.length > 0 && prevReports[0].client_id) {
    return prevReports[0].client_id;
  }
  return null;
}
