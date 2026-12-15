import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Start Google's consent screen for this user; leaves the page when it gets a URL. */
async function authorize(
  tenantId: string,
  userId: string,
  addNew: boolean,
  loginHint?: string,
) {
  const { data: session } = await supabase.auth.getSession();
  if (!session?.session?.access_token) {
    throw new Error("No session found");
  }
  const response = await supabase.functions.invoke(
    "google-analytics-auth?action=authorize",
    {
      body: {
        tenantId,
        userId,
        addNew,
        origin: window.location.origin,
        loginHint: loginHint || undefined,
      },
      headers: { Authorization: `Bearer ${session.session.access_token}` },
      method: "POST",
    },
  );
  if (response.error) {
    throw response.error;
  }
  if (response.data?.authUrl) {
    window.location.href = response.data.authUrl;
  }
}

/** Connect (or reconnect, or add) a Google account, and disconnect one. */
export function useGoogleAnalyticsActions(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  const queryClient = useQueryClient();
  const [isConnecting, setIsConnecting] = useState(false);

  /** loginHint (a Google email) preselects that account, so "חבר מחדש" renews the right one. */
  async function connect(addNew = false, loginHint?: string) {
    if (!tenantId || !userId) {
      toast.error("נא להתחבר למערכת");
      return;
    }
    setIsConnecting(true);
    try {
      await authorize(tenantId, userId, addNew, loginHint);
    } catch (error: unknown) {
      console.error("Error connecting to Google Analytics:", error);
      toast.error("שגיאה בהתחברות ל-Google Analytics");
    } finally {
      setIsConnecting(false);
    }
  }

  const disconnect = useMutation({
    mutationFn: async (integrationId: string) => {
      if (!integrationId) {
        throw new Error("No integration to disconnect");
      }
      const { error } = await supabase
        .from("tenant_integrations")
        .update({ is_active: false })
        .eq("id", integrationId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["google-analytics-integrations", tenantId],
      });
      toast.success("החיבור ל-Google Analytics נותק");
    },
    onError: (error) => {
      console.error("Error disconnecting:", error);
      toast.error("שגיאה בניתוק החיבור");
    },
  });

  return { connect, isConnecting, disconnect };
}

export type GoogleAnalyticsActions = ReturnType<
  typeof useGoogleAnalyticsActions
>;
