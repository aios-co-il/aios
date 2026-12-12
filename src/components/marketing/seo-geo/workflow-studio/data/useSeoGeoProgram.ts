import { useQuery } from "@tanstack/react-query";
import { seoGeoDb } from "@/lib/seoGeoDb";
import { seoGeoKeys, type SeoGeoWorkItem } from "../seoGeoWorkItem";

/** The project's SEO/GEO program, created on first open by the project's own client. */
export function useSeoGeoProgram(
  workItem: SeoGeoWorkItem,
  tenantId: string,
  clientId: string | null,
) {
  const { programKey } = seoGeoKeys(workItem.id);
  return useQuery({
    queryKey: programKey,
    queryFn: async () => {
      const { data, error } = await seoGeoDb
        .from("seo_geo_programs")
        .select("*")
        .eq("work_item_id", workItem.id)
        .maybeSingle();
      if (error) {
        throw error;
      }
      if (data) {
        return data;
      }
      // A program belongs to the project's own client; none while the screen shows another one.
      if (!workItem.client_id || workItem.client_id !== clientId) {
        return null;
      }
      const { data: created, error: insertError } = await seoGeoDb
        .from("seo_geo_programs")
        .insert({
          tenant_id: tenantId,
          client_id: workItem.client_id,
          work_item_id: workItem.id,
          auto_approve: false,
          horizon_months: 3,
        })
        .select("*")
        .single();
      if (insertError) {
        throw insertError;
      }
      return created;
    },
  });
}
