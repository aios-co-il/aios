import { readGscSettings } from "@/hooks/seo-scope/gscSettings";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";

/** Display fields from one visible Search Console connection. */
export function gscConnectionDetails(integration: ClientIntegration) {
  const settings = readGscSettings(integration.settings);
  const connectedAt = settings.connected_at;
  return {
    connectedAt,
    isOwn: !!integration._isOwn,
    label: settings.google_email || "חשבון Google",
    shareLabel: settings.google_email || "GSC",
  };
}
