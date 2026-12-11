import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { applyClientFilter } from "@/components/marketing/clientFilter";
import type { CreativeItem } from "@/components/marketing/departments/creative/types";
import { isLinkableCopyItem } from "@/components/marketing/departmentFilters";
import { copyPullSummary } from "@/components/marketing/copyHandoff";

/** Copy projects the creative project can pull copy from, loaded while enabled. */
export function useLinkableCopy(
  tenantId: string,
  linkCopyClientFilter: string | null,
  enabled: boolean,
) {
  const { data: copyItems = [] } = useQuery({
    queryKey: ["creative-linkable-copy", linkCopyClientFilter, tenantId],
    enabled: enabled && !!linkCopyClientFilter,
    queryFn: async () => {
      let query = supabase
        .from("marketing_work_items")
        .select("id,title,payload,updated_at")
        .eq("tenant_id", tenantId)
        .order("updated_at", { ascending: false });
      query = applyClientFilter(query, linkCopyClientFilter);
      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return ((data ?? []) as Array<CreativeItem>).filter((item) =>
        isLinkableCopyItem(item),
      );
    },
  });

  const pullableCopyItems = useMemo(
    () => copyItems.filter((item) => copyPullSummary(item.payload).pullable),
    [copyItems],
  );
  return { copyItems, pullableCopyItems };
}
