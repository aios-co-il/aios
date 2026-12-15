import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useManyChatTags(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["manychat-tags-for-flow", tenantId],
    enabled: Boolean(tenantId),
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "get-manychat-tags",
        {
          body: { tenantId },
        },
      );
      if (error) {
        throw error;
      }
      return Array.isArray(data?.tags) ? data.tags : [];
    },
  });
}
