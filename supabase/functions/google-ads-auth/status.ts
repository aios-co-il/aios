import { getAccessibleGoogleAdsIntegrations } from "./accounts/accessible-integrations.ts";
import { adminClient, jsonResponse } from "./context.ts";

/** Whether the user has a usable Google Ads connection here (the `check_status` action). */
export async function checkConnectionStatus(
  tenantId: string,
  userId: string,
): Promise<Response> {
  const integrations = await getAccessibleGoogleAdsIntegrations(
    adminClient(),
    tenantId,
    userId,
  );
  const primary = integrations[0];
  const isExpired = primary?.settings?.expires_at
    ? new Date(primary.settings.expires_at) < new Date()
    : false;

  return jsonResponse({
    is_connected: integrations.length > 0,
    is_expired: isExpired,
    connected_at: primary?.settings?.connected_at,
    expires_at: primary?.settings?.expires_at,
    integration_count: integrations.length,
  });
}
