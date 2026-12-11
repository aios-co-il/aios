import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SeoGeoWorkItem } from "../seoGeoWorkItem";

/** The WordPress sites of the project's own client: the program publishes to one of them. */
export function useSeoGeoWordpressSites(
  workItem: SeoGeoWorkItem,
  tenantId: string,
) {
  const { data: wpSites = [] } = useQuery({
    queryKey: ["seo-geo-wp-sites", tenantId, workItem.client_id],
    queryFn: async () => {
      if (!workItem.client_id) {
        return [];
      }
      const { data } = await supabase
        .from("social_media_wordpress_sites")
        .select("id,site_url,site_name")
        .eq("tenant_id", tenantId)
        .eq("client_id", workItem.client_id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  return wpSites;
}
