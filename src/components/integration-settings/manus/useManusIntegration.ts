import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

/** The `settings` JSON of the tenant's manus row. */
export interface ManusSettingsValue {
  api_key?: string;
  webhook_id?: string;
  [key: string]: unknown;
}

/** Call manus-api for the tenant; throw its transport error or `data.error`. */
async function invokeManus(action: string, tenantId: string) {
  const { data, error } = await supabase.functions.invoke("manus-api", {
    body: { action, tenantId },
  });
  if (error) {
    throw error;
  }
  if (data?.error) {
    throw new Error(data.error);
  }
}

/** The tenant's Manus row and every action on it. */
export function useManusIntegration() {
  const { currentTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [testing, setTesting] = useState(false);
  const key = ["manus-integration", currentTenantId];

  const { data: integration, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      if (!currentTenantId) {
        return null;
      }
      const { data } = await supabase
        .from("tenant_integrations")
        .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
        .eq("tenant_id", currentTenantId)
        .eq("integration_type", "manus")
        .maybeSingle();
      return data;
    },
    enabled: !!currentTenantId,
  });
  const settings = (integration?.settings as ManusSettingsValue | null) || {};

  const save = useMutation({
    mutationFn: async (apiKey: string) => {
      if (!currentTenantId || !apiKey.trim()) {
        throw new Error("Missing data");
      }
      const { error } = integration
        ? await supabase
            .from("tenant_integrations")
            .update({
              settings: { ...settings, api_key: apiKey.trim() },
              is_active: true,
            })
            .eq("id", integration.id)
        : await supabase.from("tenant_integrations").insert({
            tenant_id: currentTenantId,
            integration_type: "manus",
            settings: { api_key: apiKey.trim() },
            is_active: true,
          });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
      toast.success("מפתח API של Manus נשמר בהצלחה");
    },
    onError: (err: Error) => {
      toast.error(`שגיאה בשמירה: ${err.message}`);
    },
  });

  /** Ask manus-api whether the saved key works. */
  async function testConnection() {
    if (!currentTenantId) {
      return;
    }
    setTesting(true);
    try {
      await invokeManus("test_connection", currentTenantId);
      toast.success("החיבור ל-Manus תקין!");
    } catch (err) {
      toast.error(`שגיאת חיבור: ${(err as Error).message}`);
    } finally {
      setTesting(false);
    }
  }

  /** Register the results webhook with Manus. */
  async function registerWebhook() {
    if (!currentTenantId) {
      return;
    }
    try {
      await invokeManus("register_webhook", currentTenantId);
      queryClient.invalidateQueries({ queryKey: key });
      toast.success("Webhook נרשם בהצלחה!");
    } catch (err) {
      toast.error(`שגיאה ברישום webhook: ${(err as Error).message}`);
    }
  }

  /** Turn the row off. */
  async function disconnect() {
    if (!integration) {
      return;
    }
    const { error } = await supabase
      .from("tenant_integrations")
      .update({ is_active: false })
      .eq("id", integration.id);
    if (error) {
      toast.error("שגיאה בניתוק");
    } else {
      queryClient.invalidateQueries({ queryKey: key });
      toast.success("Manus נותק בהצלחה");
    }
  }

  return {
    isLoading,
    isConnected: !!integration?.is_active,
    settings,
    testing,
    save,
    testConnection,
    registerWebhook,
    disconnect,
  };
}

export type ManusIntegration = ReturnType<typeof useManusIntegration>;
