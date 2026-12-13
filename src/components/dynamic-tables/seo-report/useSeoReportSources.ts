import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserIntegrations } from "@/hooks/useUserIntegrations";
import { useSeoScope } from "@/hooks/useSeoScope";
import { fetchSeoReportClients } from "./fetchSeoReportClients";
import type {
  AhrefsProject,
  AhrefsReportRow,
  SeoIntegrationOption,
} from "./seoReportTypes";

/** Reads the client's stored Ahrefs reports, newest first. */
async function fetchSeoReports(
  tenantId: string,
  clientId: string,
): Promise<Array<AhrefsReportRow>> {
  const { data, error } = await supabase
    .from("ahrefs_reports")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("client_id", clientId)
    .order("received_at", { ascending: false });
  if (error) {
    throw error;
  }
  return (data || []) as unknown as Array<AhrefsReportRow>;
}

/** Lists the Ahrefs projects of the global Ahrefs key. */
async function fetchAhrefsProjects(): Promise<Array<AhrefsProject>> {
  const { data, error } = await supabase.functions.invoke(
    "list-ahrefs-projects",
    { body: {} },
  );
  if (error) {
    throw error;
  }
  return (data?.projects || []) as Array<AhrefsProject>;
}

/**
 * Loads everything the SEO report dialog reads: clients, the selected
 * client's reports, Ahrefs projects and the GSC/GA connections across the
 * client's SEO scope.
 */
export function useSeoReportSources(
  tenantId: string | null | undefined,
  selectedClient: string,
  open: boolean,
  assignedClientIds: Array<string> | undefined,
) {
  const { data: clients = [] } = useQuery({
    queryKey: ["seo-report-clients", tenantId],
    queryFn: () => fetchSeoReportClients(tenantId as string, assignedClientIds),
    enabled: !!tenantId && open,
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery({
    queryKey: ["seo-reports", tenantId, selectedClient],
    queryFn: () => fetchSeoReports(tenantId as string, selectedClient),
    enabled: !!tenantId && !!selectedClient,
  });

  const seoScope = useSeoScope(selectedClient || undefined);
  const integrationTenantIds = useMemo(() => {
    const set = new Set<string>();
    if (tenantId) {
      set.add(tenantId);
    }
    (seoScope.data?.accessibleTenantIds || []).forEach((t) => set.add(t));
    return Array.from(set);
  }, [tenantId, seoScope.data?.accessibleTenantIds]);

  const { data: ahrefsProjects = [], isLoading: ahrefsProjectsLoading } =
    useQuery({
      queryKey: ["ahrefs-projects-picker"],
      queryFn: fetchAhrefsProjects,
      enabled: open,
      staleTime: 5 * 60 * 1000,
    });

  const integrationsEnabled = open && integrationTenantIds.length > 0;
  const { data: gscIntegrations = [] } = useUserIntegrations(
    integrationTenantIds,
    "google_search_console",
    { enabled: integrationsEnabled },
  );
  const { data: gaIntegrations = [] } = useUserIntegrations(
    integrationTenantIds,
    "google_analytics",
    { enabled: integrationsEnabled },
  );

  return {
    clients,
    reports,
    reportsLoading,
    ahrefsProjects,
    ahrefsProjectsLoading,
    gscIntegrations: gscIntegrations as unknown as Array<SeoIntegrationOption>,
    gaIntegrations: gaIntegrations as unknown as Array<SeoIntegrationOption>,
  };
}
