import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ManyChatIntegrationState } from "./useManyChatIntegration";

/** Save the API key and meeting settings onto the tenant's ManyChat row. */
export function useSaveManyChat(
  tenantId: string | null | undefined,
  state: ManyChatIntegrationState,
) {
  const queryClient = useQueryClient();
  const { integration, apiKey, meeting } = state;

  return useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("No tenant");
      }
      const settings = {
        meeting_trigger_name: meeting.triggerName,
        meeting_custom_fields: {
          meeting_date: meeting.dateFieldId || undefined,
          meeting_time: meeting.timeFieldId || undefined,
          meeting_location: meeting.locationFieldId || undefined,
          contact_name: meeting.contactNameFieldId || undefined,
        },
      };
      const isActive =
        apiKey.trim().length > 0 || Boolean(integration?.has_credential);
      const { error } = integration
        ? await supabase
            .from("tenant_integrations")
            .update({
              tenant_id: tenantId,
              integration_type: "manychat",
              is_active: isActive,
              auto_sync_enabled: false,
              settings,
              ...(apiKey.trim()
                ? { api_key: apiKey, api_token_last_4: apiKey.slice(-4) }
                : {}),
            })
            .eq("id", String(integration.id))
        : await supabase.from("tenant_integrations").insert({
            tenant_id: tenantId,
            integration_type: "manychat",
            api_key: apiKey,
            api_token_last_4: apiKey.slice(-4),
            is_active: isActive,
            auto_sync_enabled: false,
            settings,
          });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["manychat-integration", tenantId],
      });
      queryClient.invalidateQueries({ queryKey: ["manychat-tags", tenantId] });
      toast.success("הגדרות ManyChat נשמרו בהצלחה");
    },
    onError: (error: Error) => {
      console.error("Save error:", error);
      toast.error("שגיאה בשמירת ההגדרות");
    },
  });
}
