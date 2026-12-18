import { supabase } from "@/integrations/supabase/client";
import type { MakeConnection, MakeSettingsStatus } from "./makeTypes";

export interface MakeConnectionsResult {
  connections: Array<MakeConnection>;
  error: string | null;
}

const MAKE_NOT_CONFIGURED_ERROR =
  "Make.com לא מוגדר. נא להגדיר בהגדרות > Make Settings";

const MAKE_FORBIDDEN_ERROR =
  "אין הרשאה לקרוא Connections ב‑Make.com. ודא שה‑API Token כולל הרשאות connections:read ושאתה משתמש ב‑Team ID הנכון.";

/** Reads the tenant's Make.com connection status without exposing its API token. */
export async function fetchMakeSettingsStatus(
  tenantId: string,
): Promise<MakeSettingsStatus | null> {
  const { data, error } = await supabase.rpc("make_settings_status", {
    p_tenant_id: tenantId,
  });
  if (error) {
    throw error;
  }

  return (data ?? null) as unknown as MakeSettingsStatus | null;
}

/** Verifies the tenant has a saved Make.com token and team ID, returning non-secret settings. */
export function assertMakeConfigured(
  status: MakeSettingsStatus | null | undefined,
): { region: string; templateScenarioId?: string } {
  const settings = status?.settings;
  if (!status?.has_token || !settings?.team_id) {
    throw new Error(MAKE_NOT_CONFIGURED_ERROR);
  }

  return {
    region: settings.region || "eu1",
    templateScenarioId: settings.google_ads_template_scenario_id,
  };
}

/** Invokes the `make-api` edge function using tenant-scoped server-side credentials. */
export function invokeMakeApiForTenant(
  action: string,
  tenantId: string,
  region: string,
  payload: Record<string, unknown> = {},
) {
  return supabase.functions.invoke("make-api", {
    body: {
      action,
      tenant_id: tenantId,
      region,
      ...payload,
    },
  });
}

function formatMakeConnectionsError(message: string): string {
  const is403 =
    message.includes("403") ||
    message.includes("SC403") ||
    message.toLowerCase().includes("permission");

  return is403 ? MAKE_FORBIDDEN_ERROR : message;
}

/** Lists Google Ads connections from Make.com using the tenant's server-side credentials. */
export async function listGoogleAdsMakeConnections(
  tenantId: string | null | undefined,
  status: MakeSettingsStatus | null | undefined,
): Promise<MakeConnectionsResult> {
  const teamId = status?.settings?.team_id;
  if (!tenantId || !status?.has_token || !teamId) {
    return { connections: [], error: null };
  }

  try {
    const { data, error } = await invokeMakeApiForTenant(
      "list_google_ads_connections",
      tenantId,
      status.settings?.region || "eu1",
    );

    if (error) {
      return {
        connections: [],
        error: formatMakeConnectionsError(error.message || "שגיאה לא ידועה"),
      };
    }

    if (data?.error) {
      return {
        connections: [],
        error: formatMakeConnectionsError(String(data.error)),
      };
    }

    return {
      connections: (data?.connections as Array<MakeConnection>) || [],
      error: null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { connections: [], error: msg };
  }
}
