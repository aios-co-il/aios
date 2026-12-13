import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The lead's tag ids, read only when the caller did not pass them in. */
export function useLeadTagIds(
  tenantId: string | null | undefined,
  leadId: string,
  initialTagIds: Array<string> | undefined,
) {
  return useQuery({
    queryKey: ["lead-tags", leadId],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !tenantId) {
        return [];
      }

      const { data, error } = await supabase
        .from("chat_contact_tags")
        .select("tag_id")
        .eq("lead_id", leadId)
        .eq("tenant_id", tenantId);

      if (error) {
        throw error;
      }
      return data.map((ct) => ct.tag_id);
    },
    enabled: !!tenantId && !!leadId && initialTagIds === undefined,
    staleTime: 30000,
  });
}
