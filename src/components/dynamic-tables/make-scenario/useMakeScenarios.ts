import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MakeApiSettings, MakeScenario } from "./makeScenarioTypes";

/** Reads the tenant's Make.com connection without its token (make_settings_status). */
async function fetchMakeSettings(
  tenantId: string | undefined,
): Promise<MakeApiSettings | null> {
  if (!tenantId) {
    return null;
  }
  const { data, error } = await supabase.rpc("make_settings_status", {
    p_tenant_id: tenantId,
  });
  if (error) {
    throw error;
  }
  const status = data as {
    has_token?: boolean;
    settings?: { team_id?: string; region?: string };
  } | null;
  if (!status) {
    return null;
  }
  return {
    tenant_id: tenantId,
    has_token: !!status.has_token,
    team_id: status.settings?.team_id,
    region: status.settings?.region,
  };
}

/** Lists the team's scenarios; failures show as an empty list. */
async function fetchMakeScenarios(
  api: MakeApiSettings | null,
): Promise<Array<MakeScenario>> {
  if (!api?.has_token || !api?.team_id) {
    return [];
  }
  const { data, error } = await supabase.functions.invoke("make-api", {
    body: {
      action: "list_scenarios",
      tenant_id: api.tenant_id,
      region: api.region || "eu1",
    },
  });
  if (error || data?.error) {
    console.error("Error fetching scenarios:", error || data?.error);
    return [];
  }
  return data?.scenarios || [];
}

/** Loads the tenant's Make.com connection and its scenarios. */
export function useMakeScenarios(tenantId: string | undefined) {
  const { data: makeApiSettings = null } = useQuery({
    queryKey: ["make-settings", tenantId],
    queryFn: () => fetchMakeSettings(tenantId),
    enabled: !!tenantId,
  });

  const { data: scenarios = [], isLoading: loadingScenarios } = useQuery({
    queryKey: ["make-scenarios", tenantId],
    queryFn: () => fetchMakeScenarios(makeApiSettings),
    enabled: !!makeApiSettings?.has_token && !!makeApiSettings?.team_id,
  });

  return { makeApiSettings, scenarios, loadingScenarios };
}
