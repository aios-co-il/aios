import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

import type { AggregatedData } from "./gscQueries";

/** A GSC table's per-query sums for a date filter, from crm-records. */
export function useSearchConsoleData(tableId: string, dateFilter: string) {
  return useQuery({
    queryKey: ["search-console-aggregated", tableId, dateFilter],
    queryFn: async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }
      const params = new URLSearchParams({
        table_id: tableId,
        aggregated: "search_console",
        date_filter: dateFilter,
      });
      const response = await supabase.functions.invoke(
        `crm-records?${params.toString()}`,
        { method: "GET" },
      );
      if (response.error) {
        throw response.error;
      }
      return response.data as AggregatedData;
    },
    enabled: !!tableId,
  });
}
