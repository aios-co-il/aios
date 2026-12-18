import { loadNamedLine } from "../whatsapp/named-line.ts";

/** The WhatsApp line a campaigner step sends from, with its credentials. */
export type CampaignerSender = {
  integration: any;
  providerType: "green_api" | "manus_wa";
  idInstance: string;
  apiTokenInstance: string;
};

/**
 * The line the step names when it is active (Green API or Manus, the
 * automation's tenant's own or shared with it), else the run tenant's first
 * active Green API line; missing credentials throw.
 */
export async function resolveCampaignerSender(
  supabase: any,
  integrationId: unknown,
  tenantId: string,
  automationTenantId: string | null,
): Promise<CampaignerSender> {
  let integration: any = null;
  let providerType: "green_api" | "manus_wa" = "green_api";

  if (typeof integrationId === "string" && integrationId) {
    const specificIntegration = await loadNamedLine(
      supabase,
      integrationId,
      automationTenantId,
    );

    if (specificIntegration) {
      integration = specificIntegration;
      if (specificIntegration.integration_type === "manus_wa") {
        providerType = "manus_wa";
      }
    }
  }

  // Fallback to first active Green API integration
  if (!integration) {
    const { data: fallbackIntegration, error: integrationError } =
      await supabase
        .from("tenant_integrations")
        .select("id, api_key, settings, user_id, integration_type, instance_id")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "green_api")
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();

    if (integrationError || !fallbackIntegration) {
      throw new Error("לא נמצא חיבור WhatsApp פעיל");
    }
    integration = fallbackIntegration;
  }

  let idInstance: string;
  let apiTokenInstance: string;
  if (providerType === "manus_wa") {
    idInstance = integration.settings?.instance_id || integration.instance_id;
    apiTokenInstance = integration.api_key;
    if (!idInstance || !apiTokenInstance) {
      throw new Error("הגדרות Manus WhatsApp חסרות");
    }
  } else {
    idInstance =
      integration.settings?.idInstance ||
      integration.settings?.instance_id ||
      integration.instance_id;
    apiTokenInstance =
      integration.settings?.apiTokenInstance || integration.api_key;
    if (!idInstance || !apiTokenInstance) {
      throw new Error("הגדרות Green API חסרות");
    }
  }
  return { integration, providerType, idInstance, apiTokenInstance };
}
