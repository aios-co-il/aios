import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AiUsageRow } from "./summarize";

/** AI usage rows of the last `days` days; the RPC scopes them to the caller's org (super admin: all). */
export function useAiUsage(tenantId: string | null | undefined, days: number) {
  return useQuery({
    queryKey: ["ai-usage", tenantId, days],
    queryFn: tenantId
      ? async (): Promise<Array<AiUsageRow>> => {
          const { data, error } = await supabase.rpc("ai_usage_summary", {
            p_days: days,
          });
          if (error) {
            throw error;
          }
          return data ?? [];
        }
      : skipToken,
  });
}
