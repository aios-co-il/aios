import { useQuery } from "@tanstack/react-query";
import { seoGeoDb, type SeoGeoKeyword } from "@/lib/seoGeoDb";
import { seoGeoKeys } from "../seoGeoWorkItem";

/** The project's keywords in plan order. */
export function useSeoGeoKeywords(workItemId: string) {
  const { keywordsKey } = seoGeoKeys(workItemId);
  return useQuery({
    queryKey: keywordsKey,
    queryFn: async () => {
      const { data, error } = await seoGeoDb
        .from("seo_geo_keywords")
        .select("*")
        .eq("work_item_id", workItemId)
        .order("sort_order");
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<SeoGeoKeyword>;
    },
  });
}
