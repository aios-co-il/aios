import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchCallerClientIds } from "@/lib/clientIds";

/**
 * The clients the reports list names and filters by: those of the open
 * organization's own and shared agencies, and those the user works on in
 * another organization, whose reports `crm-tables` lists too.
 */
export function useReportClients(
  tenantId: string | null | undefined,
  agencies: Array<{ id: string }>,
) {
  const agencyIds = agencies.map((agency) => agency.id);
  return useQuery({
    queryKey: ["clients-all-with-shared", tenantId, agencyIds.join(",")],
    queryFn: async () => {
      const callerClientIds = await fetchCallerClientIds();
      const scope =
        agencyIds.length > 0
          ? `agency_id.in.(${agencyIds.join(",")})`
          : `tenant_id.eq.${tenantId}`;
      const filter =
        callerClientIds.length > 0
          ? `${scope},id.in.(${callerClientIds.join(",")})`
          : scope;
      const { data, error } = await supabase
        .from("clients")
        .select("id, name, agency_id, website, is_seo_client, services")
        .or(filter);
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });
}
