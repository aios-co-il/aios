import { asJsonObject, readText } from "@/lib/jsonFields";
import type { ClientIntegration } from "@/lib/tenantIntegrationsClient";

/** Display fields from one visible Search Console connection. */
export function gscConnectionDetails(integration: ClientIntegration) {
  const settings = asJsonObject(integration.settings);
  const connectedAt =
    typeof settings.connected_at === "string" ||
    typeof settings.connected_at === "number"
      ? settings.connected_at
      : null;
  return {
    connectedAt,
    isOwn: !!integration._isOwn,
    label: readText(settings, "google_email") || "חשבון Google",
    shareLabel: readText(settings, "google_email") || "GSC",
  };
}
