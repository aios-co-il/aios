import { skipToken, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { fetchActiveCampaigners } from "@/lib/taskCampaigners";

/**
 * Loads the campaigners, clients and leads the board's pickers and filters
 * offer, including those of agencies shared with this tenant.
 */
export function useTaskBoardLookups(
  tenantId: string | null | undefined,
  crossTenantAgencyIds: Array<string>,
) {
  // Fetch campaigners for quick filter (include cross-tenant via shared agencies)
  const { data: campaignersList = [] } = useQuery({
    queryKey: [
      "campaigners-for-task-filter",
      tenantId,
      crossTenantAgencyIds.join(","),
    ],
    queryFn: tenantId
      ? () => fetchActiveCampaigners(tenantId, crossTenantAgencyIds)
      : skipToken,
  });

  const { data: clientsList = [] } = useQuery({
    queryKey: ["clients-for-task-selector", tenantId, crossTenantAgencyIds],
    queryFn: tenantId
      ? () => fetchBoardClients(tenantId, crossTenantAgencyIds)
      : skipToken,
  });

  const { data: leadsList = [] } = useQuery({
    queryKey: ["leads-for-task-filter", tenantId, crossTenantAgencyIds],
    queryFn: tenantId
      ? () => fetchBoardLeads(tenantId, crossTenantAgencyIds)
      : skipToken,
  });

  return { campaignersList, clientsList, leadsList };
}

/** Clients of this tenant and of agencies shared with it, by name. */
async function fetchBoardClients(
  tenantId: string,
  crossTenantAgencyIds: Array<string>,
) {
  let query = supabase.from("clients").select("id, name, agency_id");
  if (crossTenantAgencyIds.length > 0) {
    query = query.or(
      `tenant_id.eq.${tenantId},agency_id.in.(${crossTenantAgencyIds.join(",")})`,
    );
  } else {
    query = query.eq("tenant_id", tenantId);
  }
  const { data, error } = await query.order("name");
  if (error) {
    throw error;
  }
  return data;
}

/** The 400 newest leads of this tenant and of agencies shared with it. */
async function fetchBoardLeads(
  tenantId: string,
  crossTenantAgencyIds: Array<string>,
) {
  let query = supabase
    .from("leads")
    .select("id, company_name, contact_name, created_at");
  if (crossTenantAgencyIds.length > 0) {
    query = query.or(
      `tenant_id.eq.${tenantId},agency_id.in.(${crossTenantAgencyIds.join(",")})`,
    );
  } else {
    query = query.eq("tenant_id", tenantId);
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(400);
  if (error) {
    throw error;
  }
  return data || [];
}
