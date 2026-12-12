import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's WhatsApp groups, by name. */
export function useTriggerGroups(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["whatsapp-groups-for-trigger", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id")
        .eq("tenant_id", tenantId)
        .order("group_name");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}

/** The tenant's chat tags, in their sort order. */
export function useTriggerTags(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["chat-tags-for-trigger", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("chat_tags")
        .select("id, name, color")
        .eq("tenant_id", tenantId)
        .order("sort_order");
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}

/** The tenant's active Green API connections. */
export function useTriggerGreenApiIntegrations(tenantId: string | undefined) {
  return useQuery({
    queryKey: ["green-api-integrations-for-trigger", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, settings, is_active, user_id, instance_id")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "green_api")
        .eq("is_active", true);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}
