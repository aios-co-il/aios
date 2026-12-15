import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getCreativeDirectStatus } from "@/components/marketing/lib/dispatchCursorCreative";

/** Status of the tenant's direct creative-agent chat; empty when it cannot be read. */
export function useCreativeDirect(tenantId: string) {
  const { data: creativeDirect } = useQuery({
    queryKey: ["creative-direct-chat", tenantId],
    queryFn: async () => {
      try {
        return await getCreativeDirectStatus({ supabase, tenantId });
      } catch {
        return { agentUrl: "", agentId: "", reused: false, open: false };
      }
    },
    staleTime: 30_000,
    retry: false,
  });
  return creativeDirect;
}
