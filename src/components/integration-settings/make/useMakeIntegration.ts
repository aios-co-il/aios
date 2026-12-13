import { useEffect, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { MakeSavedSettings, MakeSettingsStatus } from "./makeTypes";

/** Read the tenant's make_api row without its token. */
async function fetchMakeStatus(tenantId: string) {
  const { data } = await supabase.rpc("make_settings_status", {
    p_tenant_id: tenantId,
  });
  return (data ?? null) as unknown as MakeSettingsStatus | null;
}

/** The saved Make integration and the form fields loaded from it. */
export function useMakeIntegration() {
  const { tenantId } = useCurrentTenant();
  const [apiToken, setApiToken] = useState("");
  const [teamId, setTeamId] = useState("");
  const [region, setRegion] = useState("eu1");
  const [googleAdsTemplateId, setGoogleAdsTemplateId] = useState("");
  const [googleAnalyticsTemplateId, setGoogleAnalyticsTemplateId] =
    useState("");

  const { data: integration, isLoading } = useQuery({
    queryKey: ["make-settings-status", tenantId],
    queryFn: tenantId ? () => fetchMakeStatus(tenantId) : skipToken,
  });

  const hasSavedToken = Boolean(integration?.has_token);

  useEffect(() => {
    if (integration?.settings) {
      const settings = integration.settings as Partial<MakeSavedSettings>;
      setTeamId(settings.team_id || "");
      setRegion(settings.region || "eu1");
      setGoogleAdsTemplateId(settings.google_ads_template_scenario_id || "");
      setGoogleAnalyticsTemplateId(
        settings.google_analytics_template_scenario_id || "",
      );
    }
  }, [integration]);

  return {
    tenantId,
    integration,
    isLoading,
    hasSavedToken,
    isConnected: Boolean(
      integration?.is_active && (hasSavedToken || apiToken) && teamId,
    ),
    credentials: { apiToken, teamId, region, tenantId },
    templates: { googleAdsTemplateId, googleAnalyticsTemplateId },
    setApiToken,
    setTeamId,
    setRegion,
    setGoogleAdsTemplateId,
    setGoogleAnalyticsTemplateId,
  };
}

export type MakeIntegrationState = ReturnType<typeof useMakeIntegration>;
