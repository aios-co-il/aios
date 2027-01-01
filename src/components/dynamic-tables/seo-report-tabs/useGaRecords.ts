import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { type GaRecord, gaSyncRange } from "./gaRecords";

const NO_RECORDS: Array<GaRecord> = [];

/** Rows of the GA table from crm-records (daily, top pages, sources...). */
async function fetchGaRecords(tableId: string): Promise<Array<GaRecord>> {
  if (!tableId) {
    return [];
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  const response = await supabase.functions.invoke(
    `crm-records?table_id=${tableId}`,
    { method: "GET" },
  );
  if (response.error) {
    throw response.error;
  }
  return Array.isArray(response.data) ? response.data : [];
}

/**
 * GA records of the selected table, and a sync that refreshes them. A table
 * that loads with no rows is synced once automatically.
 */
export function useGaRecords(tableId: string) {
  const queryClient = useQueryClient();
  const recordsQuery = useQuery({
    queryKey: ["crm-records", tableId],
    queryFn: () => fetchGaRecords(tableId),
    enabled: !!tableId,
    staleTime: 5 * 60 * 1000,
  });
  const gaRecords = recordsQuery.data ?? NO_RECORDS;

  const syncGa = useMutation({
    mutationFn: async (syncTableId: string) => {
      const range = gaSyncRange(new Date());
      const response = await supabase.functions.invoke(
        "sync-google-analytics-data",
        { method: "POST", body: { tableId: syncTableId, ...range } },
      );
      if (response.error) {
        throw response.error;
      }
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["crm-records", tableId] });
      toast.success(
        `נתוני Analytics סונכרנו (${data?.records_synced || 0} שורות)`,
      );
    },
    onError: (error: Error) => {
      toast.error("שגיאה בסנכרון Analytics: " + error.message);
    },
  });

  // A denied foreign Analytics table comes back as an error with no rows.
  // Do not treat that as "needs sync" — syncing it would write the other client's property.
  useEffect(() => {
    if (
      tableId &&
      recordsQuery.isSuccess &&
      !recordsQuery.isError &&
      gaRecords.length === 0 &&
      !syncGa.isPending
    ) {
      syncGa.mutate(tableId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the records change, not on every mutation state
  }, [tableId, gaRecords, recordsQuery.isSuccess, recordsQuery.isError]);

  return { gaRecords, syncGa };
}
