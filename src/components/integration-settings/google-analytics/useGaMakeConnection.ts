import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MakeSettingsStatus } from "../make/makeTypes";

/** Read the tenant's Make.com row without its token (make_settings_status). */
async function fetchMakeStatus(tenantId: string) {
  const { data } = await supabase.rpc("make_settings_status", {
    p_tenant_id: tenantId,
  });
  return (data ?? null) as unknown as MakeSettingsStatus | null;
}

/** Whether Make.com is connected and has a GA template scenario. */
export function useGaMakeConnection(tenantId: string | null | undefined) {
  const { data: status, isLoading } = useQuery({
    queryKey: ["make-settings-status", tenantId],
    queryFn: tenantId ? () => fetchMakeStatus(tenantId) : skipToken,
  });
  const active = status?.is_active ? status : null;
  return {
    isLoading,
    hasMakeConnection: !!active?.has_token,
    hasGaTemplate: !!active?.settings?.google_analytics_template_scenario_id,
  };
}

export type GaMakeConnection = ReturnType<typeof useGaMakeConnection>;
