import { useQuery } from "@tanstack/react-query";
import { jsonObject } from "@functions/_shared/pulse/json";
import { supabase } from "@/integrations/supabase/client";
import {
  applyClientFilter,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import {
  readSeoPayload,
  SeoPayloadValidationError,
} from "@/components/marketing/seo-geo/seoPayload";

/** The tenant's SEO projects for the filter, and the titles of rows that failed validation. */
export function useSeoItems(
  clientFilter: MarketingClientFilter,
  tenantId: string,
  seoStageId: string | undefined,
) {
  return useQuery({
    queryKey: ["seo-department-items", clientFilter, tenantId],
    queryFn: async () => {
      let query = supabase
        .from("marketing_work_items")
        .select("id,title,status,client_id,payload,current_stage_id,updated_at")
        .eq("tenant_id", tenantId)
        .order("updated_at", { ascending: false });
      query = applyClientFilter(query, clientFilter);
      const { data, error } = await query;
      if (error) {
        throw error;
      }
      // public.workshop_assign_client repeats this rule to land an assigned project where this
      // screen lists it (20261026103411): change both together.
      const invalidItems: Array<string> = [];
      const items = (data ?? []).flatMap((item) => {
        const raw = jsonObject(item.payload);
        if (!(
          item.current_stage_id === seoStageId ||
          raw?.department === "seo" ||
          raw?.seo_plan
        )) {
          return [];
        }
        try {
          return [{ ...item, payload: readSeoPayload(item.payload) }];
        } catch (error) {
          if (!(error instanceof SeoPayloadValidationError)) {
            throw error;
          }
          console.error("Invalid SEO project", item.id, error);
          invalidItems.push(`${item.title ?? "ללא כותרת"} (${item.id})`);
          return [];
        }
      });
      return { items, invalidItems };
    },
  });
}
