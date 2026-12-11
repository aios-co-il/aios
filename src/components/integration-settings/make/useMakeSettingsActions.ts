import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { invokeMakeApi } from "./makeApi";
import { saveMakeSettings } from "./saveMakeSettings";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** Show a failed action's message. */
function toastError(title: string) {
  return (error: Error) =>
    toast({ title, description: error.message, variant: "destructive" });
}

/** Test, save and disconnect for the settings tab. */
export function useMakeSettingsActions(state: MakeIntegrationState) {
  const queryClient = useQueryClient();
  const { tenantId, integration, credentials, templates } = state;
  /** Refresh this screen's status and the Make row other screens read. */
  function invalidateMake() {
    queryClient.invalidateQueries({
      queryKey: ["make-settings-status", tenantId],
    });
    queryClient.invalidateQueries({ queryKey: ["make-integration", tenantId] });
  }

  const testConnection = useMutation({
    mutationFn: async () => {
      const data = await invokeMakeApi("test_connection", credentials);
      if (!data.success) {
        throw new Error(data.error || "Connection failed");
      }
      return data;
    },
    onSuccess: (data) => {
      toast({
        title: "החיבור הצליח!",
        description: `מחובר כ: ${data.user?.name || data.user?.email || "Unknown"}`,
      });
    },
    onError: toastError("שגיאה בחיבור"),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("No tenant selected");
      }
      await saveMakeSettings(tenantId, integration?.id, {
        api_token: credentials.apiToken,
        team_id: credentials.teamId,
        region: credentials.region,
        google_ads_template_scenario_id:
          templates.googleAdsTemplateId || undefined,
        google_analytics_template_scenario_id:
          templates.googleAnalyticsTemplateId || undefined,
        connected_at: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      invalidateMake();
      toast({
        title: "ההגדרות נשמרו",
        description: "החיבור ל-Make.com הוגדר בהצלחה",
      });
    },
    onError: toastError("שגיאה בשמירה"),
  });

  const disconnect = useMutation({
    mutationFn: async () => {
      if (!integration) {
        return;
      }
      const { error } = await supabase
        .from("tenant_integrations")
        .update({ is_active: false })
        .eq("id", integration.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      invalidateMake();
      toast({
        title: "החיבור נותק",
        description: "האינטגרציה עם Make.com נותקה",
      });
    },
  });

  return { testConnection, save, disconnect };
}
