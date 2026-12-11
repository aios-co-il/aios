import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Read the tenant's active Make.com row. */
async function fetchActiveMake(tenantId: string) {
  const { data } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    .eq("is_active", true)
    .maybeSingle();
  return data;
}

/** Whether Make.com is connected and has a GA template scenario. */
export function useGaMakeConnection(tenantId: string | null | undefined) {
  const { data: makeIntegration, isLoading } = useQuery({
    queryKey: ["make-integration", tenantId],
    queryFn: tenantId ? () => fetchActiveMake(tenantId) : skipToken,
  });
  const settings = makeIntegration?.settings as Record<string, unknown> | null;
  return {
    isLoading,
    hasMakeConnection: !!makeIntegration?.is_active && !!settings?.api_token,
    hasGaTemplate: !!settings?.google_analytics_template_scenario_id,
  };
}

export type GaMakeConnection = ReturnType<typeof useGaMakeConnection>;
