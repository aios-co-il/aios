import { useQuery } from "@tanstack/react-query";
import { seoGeoDb, type SeoGeoCalendarEntry } from "@/lib/seoGeoDb";
import { seoGeoKeys } from "../seoGeoWorkItem";

/** The project's calendar entries by date. */
export function useSeoGeoEntries(workItemId: string) {
  const { entriesKey } = seoGeoKeys(workItemId);
  return useQuery({
    queryKey: entriesKey,
    queryFn: async () => {
      const { data, error } = await seoGeoDb
        .from("seo_geo_calendar_entries")
        .select("*")
        .eq("work_item_id", workItemId)
        .order("scheduled_date");
      if (error) {
        throw error;
      }
      return (data ?? []) as Array<SeoGeoCalendarEntry>;
    },
  });
}
