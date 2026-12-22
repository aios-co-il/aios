import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

/** The account details tiktok-connect stores in the row's settings. */
export interface TikTokAccount {
  display_name?: string;
  avatar_url?: string;
  is_verified?: boolean;
  open_id?: string;
  follower_count?: number;
  following_count?: number;
  likes_count?: number;
  video_count?: number;
  bio?: string;
  profile_url?: string;
}

/** The message of a failed call, or the fallback. */
function messageOf(error: unknown, fallback: string) {
  return (error as Error | undefined)?.message || fallback;
}

/** The tenant's TikTok row, connect (also refresh) and disconnect. */
export function useTikTokIntegration() {
  const { currentTenantId } = useTenant();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);

  const { data: integration, isLoading } = useQuery({
    queryKey: ["tiktok-integration", currentTenantId],
    queryFn: async () => {
      if (!currentTenantId) {
        return null;
      }
      const { data } = await supabase
        .from("tenant_integrations")
        .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
        .eq("tenant_id", currentTenantId)
        .eq("integration_type", "tiktok")
        .maybeSingle();
      return data;
    },
    enabled: !!currentTenantId,
  });

  /** Refresh the row and the status other pages read. */
  function invalidate() {
    for (const key of ["tiktok-integration", "tiktok-integration-status"]) {
      queryClient.invalidateQueries({ queryKey: [key, currentTenantId] });
    }
  }

  const connect = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "tiktok-connect",
        {
          method: "POST",
        },
      );
      if (error) {
        throw error;
      }
      if (data?.error) {
        throw new Error(data.error);
      }
      return data;
    },
    onSuccess: () => {
      toast.success("חשבון TikTok חובר בהצלחה");
      invalidate();
    },
    onError: (e) =>
      toast.error("כשל בחיבור: " + messageOf(e, "שגיאה לא ידועה")),
    onSettled: () => setBusy(null),
  });

  const disconnect = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "tiktok-disconnect",
        {
          method: "POST",
        },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      toast.success("החשבון נותק");
      invalidate();
    },
    onError: (e) => toast.error("שגיאה בניתוק: " + messageOf(e, "")),
    onSettled: () => setBusy(null),
  });

  return {
    isLoading,
    isConnected: !!integration?.is_active,
    account: (integration?.settings as TikTokAccount | null) || {},
    busy,
    setBusy,
    connect,
    disconnect,
  };
}

export type TikTokIntegration = ReturnType<typeof useTikTokIntegration>;
