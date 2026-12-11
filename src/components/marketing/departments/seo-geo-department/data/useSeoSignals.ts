import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";

/** Counts of the client's Ahrefs reports, tracked keywords and active rank projects. */
export function useSeoSignals(
  clientFilter: MarketingClientFilter,
  tenantId: string,
) {
  const { data } = useQuery({
    queryKey: ["seo-department-signals", clientFilter, tenantId],
    queryFn: async () => {
      if (!clientFilter || clientFilter === ALL_CLIENTS_FILTER) {
        return { reports: 0, keywords: 0, projects: 0 };
      }
      const [{ count: reports }, { data: projects }] = await Promise.all([
        supabase
          .from("ahrefs_reports")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .eq("client_id", clientFilter),
        supabase
          .from("rank_tracking_projects")
          .select("id")
          .eq("tenant_id", tenantId)
          .eq("client_id", clientFilter)
          .eq("is_active", true),
      ]);
      const ids = (projects ?? []).map((project) => project.id);
      const { count: keywords } = ids.length
        ? await supabase
            .from("rank_tracking_keywords")
            .select("id", { count: "exact", head: true })
            .in("project_id", ids)
            .eq("is_active", true)
        : { count: 0 };
      return {
        reports: reports ?? 0,
        keywords: keywords ?? 0,
        projects: ids.length,
      };
    },
    enabled: !!clientFilter && clientFilter !== ALL_CLIENTS_FILTER,
  });
  return data;
}
