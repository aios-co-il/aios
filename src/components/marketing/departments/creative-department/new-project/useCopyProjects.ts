import { applyClientFilter } from "@/components/marketing/clientFilter";
import type { CreativeItem } from "@/components/marketing/departments/creative/types";
import { isLinkableCopyItem } from "@/components/marketing/departmentFilters";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

/** The client's copy projects a new creative project can link to, loaded while enabled. */
export function useCopyProjects(
  tenantId: string,
  clientId: string | null,
  enabled: boolean,
): Array<CreativeItem> {
  const { data = [] } = useQuery({
    queryKey: ["creative-create-copy-items", clientId, tenantId],
    enabled,
    queryFn: async () => {
      let query = supabase
        .from("marketing_work_items")
        .select("id,title,payload,updated_at")
        .eq("tenant_id", tenantId)
        .order("updated_at", { ascending: false });
      query = applyClientFilter(query, clientId);
      const { data: rows, error } = await query;
      if (error) {
        throw error;
      }
      return ((rows ?? []) as Array<CreativeItem>).filter((item) =>
        isLinkableCopyItem(item),
      );
    },
  });
  return data;
}
