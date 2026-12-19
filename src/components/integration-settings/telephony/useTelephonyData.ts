import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { TENANT_INTEGRATION_PUBLIC_COLUMNS } from "@/lib/tenantIntegrationsClient";

/** The signed-in user's telephony row and the tenant's active Paycall row. */
export function useTelephonyData(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  const settings = useQuery({
    queryKey: ["telephony-settings", tenantId, userId],
    queryFn:
      tenantId && userId
        ? async () => {
            const { data, error } = await supabase
              .from("telephony_settings")
              .select("*")
              .eq("tenant_id", tenantId)
              .eq("user_id", userId)
              .maybeSingle();
            if (error) {
              throw error;
            }
            return data;
          }
        : skipToken,
  });

  const paycall = useQuery({
    queryKey: ["paycall-integration", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("tenant_integrations")
            .select(TENANT_INTEGRATION_PUBLIC_COLUMNS)
            .eq("tenant_id", tenantId)
            .eq("integration_type", "paycall")
            .eq("is_active", true)
            .maybeSingle();
          return data;
        }
      : skipToken,
  });

  return {
    settings: settings.data,
    isLoading: settings.isLoading,
    paycallIntegration: paycall.data,
  };
}

/** The API key stored on a Paycall integration row, or "" when none. */
export function storedPaycallKey(
  row: { settings?: unknown } | null | undefined,
) {
  const settings = row?.settings;
  if (!settings || typeof settings !== "object") {
    return "";
  }
  const key = (settings as Record<string, unknown>).api_key;
  return typeof key === "string" ? key : "";
}
