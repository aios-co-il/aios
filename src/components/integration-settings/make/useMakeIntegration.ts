import { useEffect, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import type { MakeSavedSettings } from "./makeTypes";

/** Read the tenant's make_api integration row. */
async function fetchMakeIntegration(tenantId: string) {
  const { data } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    .maybeSingle();
  return data;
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
    queryKey: ["make-integration", tenantId],
    queryFn: tenantId ? () => fetchMakeIntegration(tenantId) : skipToken,
  });

  useEffect(() => {
    if (integration?.settings) {
      const settings = integration.settings as unknown as MakeSavedSettings;
      setApiToken(settings.api_token || "");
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
    isConnected: Boolean(integration?.is_active && apiToken && teamId),
    credentials: { apiToken, teamId, region },
    templates: { googleAdsTemplateId, googleAnalyticsTemplateId },
    setApiToken,
    setTeamId,
    setRegion,
    setGoogleAdsTemplateId,
    setGoogleAnalyticsTemplateId,
  };
}

export type MakeIntegrationState = ReturnType<typeof useMakeIntegration>;
