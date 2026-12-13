import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's WhatsApp groups that are not blocked, by name. */
export function useRecipientGroups(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["recipient-wa-groups", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id, is_blocked")
        .eq("tenant_id", tenantId)
        .eq("is_blocked", false)
        .order("group_name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}
