import { loadNamedLine } from "./named-line.ts";

/**
 * The line a multi-recipient step sends from: external Green API credentials,
 * else the line it names (the automation's tenant's own or shared with it),
 * else the run tenant's first active Green API line.
 */
export async function resolveWaIntegration(
  supabase: any,
  config: any,
  tenantId: string,
  automationTenantId: string | null,
) {
  const integration_id =
    config.integration_id || config.green_api_integration_id;
  let providerType: "green_api" | "manus_wa" = "green_api";
  let integration: any = null;
  let idInstance = "";
  let apiTokenInstance = "";

  if (
    config.green_api_mode === "external" &&
    config.external_instance_id &&
    config.external_api_token
  ) {
    return {
      idInstance: config.external_instance_id,
      apiTokenInstance: config.external_api_token,
      providerType: "green_api" as const,
      connectionUserId: null,
      integrationId: null,
    };
  }

  if (integration_id) {
    const row = await loadNamedLine(
      supabase,
      integration_id,
      automationTenantId,
    );
    if (row) {
      integration = row;
      if (row.integration_type === "manus_wa") {
        providerType = "manus_wa";
      }
    }
  }
  if (!integration) {
    const { data: row } = await supabase
      .from("tenant_integrations")
      .select("id, api_key, settings, user_id, integration_type, instance_id")
      .eq("tenant_id", tenantId)
      .eq("integration_type", "green_api")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    if (!row) {
      throw new Error("לא נמצא חיבור WhatsApp פעיל");
    }
    integration = row;
  }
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
  return {
    idInstance,
    apiTokenInstance,
    providerType,
    connectionUserId:
      typeof integration.user_id === "string" ? integration.user_id : null,
    integrationId: typeof integration.id === "string" ? integration.id : null,
    gatewaySettings: integration.settings ?? null,
  };
}
