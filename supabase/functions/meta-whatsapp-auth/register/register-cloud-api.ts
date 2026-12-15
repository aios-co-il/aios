// register_cloud_api: one-time Cloud API registration for an already
// connected number that is still ON_PREMISE.
import { reply } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";
import type { Json } from "../../_shared/database.types.ts";
import { registerNumber, type LineSettings } from "./register-number.ts";

/** Checks the PIN and the caller's line, then registers its number. */
export async function registerCloudApi(call: AuthCall): Promise<Response> {
  const { admin, app, tenantId } = call;
  if (!app.appId || !app.appSecret) {
    return reply({ error: "meta_whatsapp_not_configured" }, 503);
  }
  const integrationId = textField(call.body, "integration_id");
  const pin = textField(call.body, "pin").replace(/\D/g, "");
  if (!integrationId) {
    return reply({ error: "integration_id_required" }, 400);
  }
  if (!/^\d{6}$/.test(pin)) {
    return reply(
      {
        error: "יש להזין PIN בן 6 ספרות מאימות דו-שלבי של WhatsApp Business",
        code: "pin_required",
      },
      400,
    );
  }

  const { data: integration } = await admin
    .from("tenant_integrations")
    .select("id,user_id,settings,is_active")
    .eq("id", integrationId)
    .eq("tenant_id", tenantId)
    .eq("integration_type", "meta_whatsapp")
    .maybeSingle();
  if (
    !integration?.is_active ||
    (integration.user_id !== call.user.id && !call.superAdmin)
  ) {
    return reply({ error: "forbidden" }, 403);
  }

  const settings = settingsObject(integration.settings);
  const phoneNumberId = String(settings.phone_number_id ?? "");
  if (!phoneNumberId) {
    return reply({ error: "phone_number_id_missing" }, 400);
  }

  const { data: tokenRow, error: tokenError } = await admin
    .from("meta_whatsapp_tokens")
    .select("access_token")
    .eq("integration_id", integrationId)
    .maybeSingle();
  if (tokenError) {
    throw tokenError;
  }
  if (!tokenRow?.access_token) {
    return reply({ error: "meta_whatsapp_token_missing" }, 400);
  }

  return await registerNumber(call, {
    integrationId,
    settings,
    phoneNumberId,
    token: tokenRow.access_token,
    pin,
  });
}

/** The line's settings as an object ({} when unset). */
function settingsObject(settings: Json | null): LineSettings {
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? settings
    : {};
}
