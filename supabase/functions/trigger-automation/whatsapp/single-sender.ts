/** The line a single-recipient step sends from; `integration` is null for external credentials. */
export type SingleSender = {
  idInstance: string;
  apiTokenInstance: string;
  integration: any;
  providerType: "green_api" | "manus_wa";
};

/**
 * External Green API credentials when the step gives them, else the line it
 * names when active, else the tenant's first active Green API line.
 */
export async function resolveSingleSender(
  supabase: any,
  config: any,
  tenantId: string,
): Promise<SingleSender> {
  const { green_api_mode, external_instance_id, external_api_token } = config;
  const integration_id =
    config.integration_id || config.green_api_integration_id;
  if (
    green_api_mode === "external" &&
    external_instance_id &&
    external_api_token
  ) {
    return {
      idInstance: external_instance_id,
      apiTokenInstance: external_api_token,
      integration: null,
      providerType: "green_api",
    };
  }

  let integration: any = null;
  let providerType: "green_api" | "manus_wa" = "green_api";
  if (integration_id) {
    const { data: specificIntegration, error } = await supabase
      .from("tenant_integrations")
      .select("id, api_key, settings, user_id, integration_type, instance_id")
      .eq("id", integration_id)
      .eq("is_active", true)
      .maybeSingle();
    if (!error && specificIntegration) {
      integration = specificIntegration;
      if (specificIntegration.integration_type === "manus_wa") {
        providerType = "manus_wa";
      }
    }
  }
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
    // Support both naming conventions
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
  return { idInstance, apiTokenInstance, integration, providerType };
}
