import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { WaIntegrationRow, WaProvider } from "./types";

/** Active Green API and Manus connections of the tenant, optionally of one provider. */
export function useWaIntegrations(
  tenantId: string | undefined,
  providerFilter: WaProvider | undefined,
) {
  return useQuery({
    queryKey: ["wa-integrations-for-flow", tenantId, providerFilter || "all"],
    queryFn: async (): Promise<Array<WaIntegrationRow>> => {
      if (!tenantId) {
        return [];
      }
      const types = providerFilter
        ? [providerFilter]
        : ["green_api", "manus_wa"];
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, integration_type, settings, is_active, user_id")
        .eq("tenant_id", tenantId)
        .in("integration_type", types)
        .eq("is_active", true);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: !!tenantId,
  });
}
