import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ChatTag } from "./chatTag";

/** The tenant's tags, in their sort order. */
export function useChatTags(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: ["chat-tags", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("chat_tags")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("sort_order", { ascending: true });

      if (error) {
        throw error;
      }
      return data as Array<ChatTag>;
    },
    enabled: !!tenantId,
    staleTime: 60000,
  });
}
