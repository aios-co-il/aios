import {
  resolveMetaIntegration,
  resolveMetaSenderUserId,
} from "../whatsapp/meta-integration.ts";
import {
  addMetaMessage,
  checkedMetaDestination,
  metaSendPayload,
} from "../whatsapp/meta-payload.ts";

/**
 * Sends a Meta WhatsApp step (an approved template or text) through
 * send-meta-whatsapp-message as the service role; any refusal throws.
 */
export async function executeMetaWhatsappMessage(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const sendMode = config.send_mode === "template" ? "template" : "text";
  const { data: tenant } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .maybeSingle();
  const tenantSlug = tenant?.slug;
  const integration = await resolveMetaIntegration(supabase, config, tenantId);
  const senderUserId = await resolveMetaSenderUserId(
    supabase,
    integration,
    tenantId,
  );
  const phoneNumber = checkedMetaDestination(config, data, tenantId);
  const payload = await metaSendPayload(supabase, config, data, {
    tenantId,
    integrationId: integration.id,
    senderUserId,
    phoneNumber,
  });
  addMetaMessage(payload, config, data, sendMode, tenantSlug);
  const result = await postMetaSend(payload);
  return {
    success: true,
    provider: "meta_whatsapp",
    integration_id: integration.id,
    phone_number: phoneNumber,
    send_mode: sendMode,
    result,
  };
}

/** Posts the body to send-meta-whatsapp-message; a failed send throws its error and ops hint. */
async function postMetaSend(payload: Record<string, unknown>) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const response = await fetch(
    `${supabaseUrl}/functions/v1/send-meta-whatsapp-message`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(payload),
    },
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.error) {
    const parts = [
      result?.error || `Meta WhatsApp send failed (${response.status})`,
      result?.ops_hint ? `תפעול: ${result.ops_hint}` : null,
    ].filter(Boolean);
    throw new Error(parts.join(" — "));
  }
  return result;
}
