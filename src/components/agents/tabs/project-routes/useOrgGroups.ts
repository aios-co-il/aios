import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The org's registered WhatsApp groups that are not blocked, by name. */
export function useOrgGroups(tenantId: string) {
  return useQuery({
    queryKey: ["carmen-project-route-groups", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("whatsapp_groups")
            .select("group_chat_id, group_name")
            .eq("tenant_id", tenantId)
            .eq("is_blocked", false)
            .order("group_name");
          if (error) {
            throw error;
          }
          return data ?? [];
        }
      : skipToken,
  });
}
