import type { RecordingRow } from "./types";
import { supabase } from "@/integrations/supabase/client";
import { TRANSCRIPT_ONLY_PATTERN } from "../../../../../supabase/functions/_shared/transcript-only-recordings.ts";
import { useQuery } from "@tanstack/react-query";

/** The tenant's 50 latest meeting recordings, of one client when given, loaded while enabled. */
export function useRecordings(
  tenantId: string,
  clientId: string | null,
  enabled: boolean,
): Array<RecordingRow> {
  const { data = [] } = useQuery({
    queryKey: ["copy-department-recordings", tenantId, clientId],
    enabled,
    queryFn: async () => {
      let query = supabase
        .from("zoom_recordings")
        .select("*")
        .eq("tenant_id", tenantId)
        .not("meeting_id", "like", TRANSCRIPT_ONLY_PATTERN)
        .order("start_time", { ascending: false })
        .limit(50);
      if (clientId) {
        query = query.eq("client_id", clientId);
      }
      const { data: rows, error } = await query;
      if (error) {
        throw error;
      }
      return (rows ?? []) as Array<RecordingRow>;
    },
  });
  return data;
}
