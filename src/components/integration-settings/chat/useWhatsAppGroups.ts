import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { MaybeId } from "./useChatProviderRows";

/** Read the tenant's WhatsApp groups with their agency name. */
async function fetchGroups(tenantId: MaybeId) {
  if (!tenantId) {
    return [];
  }
  const { data, error } = await supabase
    .from("whatsapp_groups")
    .select("*, agencies(name)")
    .eq("tenant_id", tenantId)
    .order("group_name");
  if (error) {
    throw error;
  }
  return data || [];
}

/** The tenant's WhatsApp groups and the block / unblock action. */
export function useWhatsAppGroups(tenantId: MaybeId) {
  const queryClient = useQueryClient();
  const { data: groups = [], isLoading } = useQuery({
    queryKey: ["whatsapp-groups", tenantId],
    queryFn: () => fetchGroups(tenantId),
    enabled: !!tenantId,
  });

  const toggleGroup = useMutation({
    mutationFn: async ({
      groupId,
      isBlocked,
    }: {
      groupId: string;
      isBlocked: boolean;
    }) => {
      const { error } = await supabase
        .from("whatsapp_groups")
        .update({ is_blocked: isBlocked })
        .eq("id", groupId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("סטטוס קבוצה עודכן בהצלחה");
      for (const key of [
        "whatsapp-groups",
        "chat-contacts",
        "unknown-contacts",
      ]) {
        queryClient.invalidateQueries({ queryKey: [key, tenantId] });
      }
    },
    onError: (error) => {
      toast.error("שגיאה בעדכון סטטוס קבוצה");
      console.error("Toggle group error:", error);
    },
  });

  return { groups, isLoading, toggleGroup };
}

export type WhatsAppGroupsState = ReturnType<typeof useWhatsAppGroups>;
export type WhatsAppGroup = WhatsAppGroupsState["groups"][number];
