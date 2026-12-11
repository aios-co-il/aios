import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MakeApiSettings, MakeScenario } from "./makeScenarioTypes";

/** Reads the tenant's Make.com API connection row. */
async function fetchMakeSettings(tenantId: string | undefined) {
  if (!tenantId) {
    return null;
  }
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}

/** Lists the team's scenarios; failures show as an empty list. */
async function fetchMakeScenarios(
  api: MakeApiSettings | null,
): Promise<Array<MakeScenario>> {
  if (!api?.api_token || !api?.team_id) {
    return [];
  }
  const { data, error } = await supabase.functions.invoke("make-api", {
    body: {
      action: "list_scenarios",
      api_token: api.api_token,
      team_id: api.team_id,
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
  const { data: makeSettings } = useQuery({
    queryKey: ["make-settings", tenantId],
    queryFn: () => fetchMakeSettings(tenantId),
    enabled: !!tenantId,
  });
  const makeApiSettings = makeSettings?.settings as MakeApiSettings | null;

  const { data: scenarios = [], isLoading: loadingScenarios } = useQuery({
    queryKey: ["make-scenarios", tenantId],
    queryFn: () => fetchMakeScenarios(makeApiSettings),
    enabled: !!makeApiSettings?.api_token && !!makeApiSettings?.team_id,
  });

  return { makeApiSettings, scenarios, loadingScenarios };
}
