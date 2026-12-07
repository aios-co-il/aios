// Saves one Kapso number as the organization's `meta_whatsapp` line and
// points the number's Kapso webhook at meta-whatsapp-webhook.
import { KAPSO_GRAPH_VERSION } from "../_shared/kapso/cloud-api.ts";
import {
  type Caller,
  ConnectRefusal,
  type KapsoConnectDeps,
  type SavedLine,
} from "./contract.ts";
import type { KapsoPhoneNumber, KapsoPlatform } from "./platform.ts";

/** One number: its line row, then its Meta-format webhook to meta-whatsapp-webhook. */
export async function connectNumber(
  number: KapsoPhoneNumber,
  customerId: string,
  caller: Caller,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<SavedLine> {
  const { admin } = deps;
  const { data: existing, error: existingError } = await admin
    .from("tenant_integrations")
    .select("id,tenant_id,settings")
    .eq("integration_type", "meta_whatsapp")
    .filter("settings->>phone_number_id", "eq", number.phone_number_id)
    .maybeSingle();
  if (existingError) {
    throw existingError;
  }
  if (existing && existing.tenant_id !== caller.tenantId) {
    throw new ConnectRefusal(409, "number_connected_to_another_organization");
  }

  const previous = (existing?.settings ?? {}) as Record<string, unknown>;
  const settings = {
    provider: "kapso",
    kapso_customer_id: customerId,
    kapso_webhook_id:
      previous.provider === "kapso"
        ? (previous.kapso_webhook_id ?? null)
        : null,
    waba_id: number.business_account_id,
    phone_number_id: number.phone_number_id,
    display_phone_number: number.display_phone_number,
    verified_name: number.verified_name,
    quality_rating: number.quality_rating,
    platform_type: "CLOUD_API",
    coexistence_enabled: number.is_coexistence === true,
    onboarding_method: "kapso_setup_link",
    graph_version: KAPSO_GRAPH_VERSION,
  };
  const payload = {
    tenant_id: caller.tenantId,
    user_id: caller.userId,
    integration_type: "meta_whatsapp",
    api_key: null,
    api_token_last_4: null,
    instance_id: number.phone_number_id,
    display_name:
      number.verified_name || number.display_phone_number || "WhatsApp Kapso",
    connection_visibility: "org",
    is_active: true,
    settings,
  };
  // Select-then-write: the line is keyed by settings->>phone_number_id, which
  // has no unique constraint to upsert on.
  const write = existing
    ? admin.from("tenant_integrations").update(payload).eq("id", existing.id)
    : admin.from("tenant_integrations").insert(payload);
  const { data: line, error: saveError } = await write.select("id").single();
  if (saveError) {
    throw saveError;
  }

  if (!settings.kapso_webhook_id) {
    await attachWebhook(line.id, settings, Boolean(existing), deps, platform);
  }
  return {
    integration_id: line.id,
    phone_number_id: number.phone_number_id,
    display_phone_number: number.display_phone_number,
    verified_name: number.verified_name,
  };
}

/** Creates the number's Kapso webhook and records its id; a new line is removed when this fails. */
async function attachWebhook(
  integrationId: string,
  settings: Record<string, unknown>,
  lineExisted: boolean,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<void> {
  const { admin } = deps;
  try {
    const webhookId = await platform.createMetaWebhook(
      String(settings.phone_number_id),
      `${deps.supabaseUrl}/functions/v1/meta-whatsapp-webhook`,
      deps.webhookSecret,
    );
    const { error } = await admin
      .from("tenant_integrations")
      .update({ settings: { ...settings, kapso_webhook_id: webhookId } })
      .eq("id", integrationId);
    if (error) {
      throw error;
    }
  } catch (error) {
    if (!lineExisted) {
      const { error: rollbackError } = await admin
        .from("tenant_integrations")
        .delete()
        .eq("id", integrationId);
      if (rollbackError) {
        console.error("[kapso] line rollback failed", rollbackError);
      }
    }
    throw error;
  }
}
