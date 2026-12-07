// Saves one Kapso number as the organization's `meta_whatsapp` line, lists
// it in kapso_whatsapp_lines (what lets the line use the Kapso key) and
// points the number's Kapso webhook at meta-whatsapp-webhook.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  KAPSO_GRAPH_VERSION,
  KAPSO_PROVIDER,
} from "../_shared/kapso/cloud-api.ts";
import type { Caller, KapsoConnectDeps } from "./contract.ts";
import type { KapsoPhoneNumber, KapsoPlatform } from "./platform.ts";
import { existingLine } from "./existing-line.ts";
import type { SavedLine } from "./response.ts";

/** One number: its line row, its kapso_whatsapp_lines row, then its webhook. */
export async function connectNumber(
  number: KapsoPhoneNumber,
  customerId: string,
  caller: Caller,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<SavedLine> {
  const { admin } = deps;
  const existing = await existingLine(admin, number.phone_number_id, caller);
  const lineId = await writeLine(admin, number, caller, existing?.id ?? null);

  try {
    // The unique phone_number_id index makes a second organization (or a
    // concurrent complete) fail here, before any webhook is created.
    const { error: kapsoError } = await admin
      .from("kapso_whatsapp_lines")
      .upsert(
        {
          integration_id: lineId,
          tenant_id: caller.tenantId,
          kapso_customer_id: customerId,
          phone_number_id: number.phone_number_id,
          waba_id: number.business_account_id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "integration_id" },
      );
    if (kapsoError) {
      throw kapsoError;
    }
    if (!existing?.kapsoWebhookId) {
      await attachWebhook(
        lineId,
        number.phone_number_id,
        caller,
        deps,
        platform,
      );
    }
  } catch (error) {
    if (!existing) {
      await removeLine(admin, lineId, caller.tenantId);
    }
    throw error;
  }

  return {
    integration_id: lineId,
    phone_number_id: number.phone_number_id,
    display_phone_number: number.display_phone_number,
    verified_name: number.verified_name,
  };
}

/** Inserts or updates the line row; returns its id. */
async function writeLine(
  admin: SupabaseClient,
  number: KapsoPhoneNumber,
  caller: Caller,
  existingId: string | null,
): Promise<string> {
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
    settings: {
      provider: KAPSO_PROVIDER,
      waba_id: number.business_account_id,
      phone_number_id: number.phone_number_id,
      display_phone_number: number.display_phone_number,
      verified_name: number.verified_name,
      quality_rating: number.quality_rating,
      platform_type: "CLOUD_API",
      coexistence_enabled: number.is_coexistence === true,
      onboarding_method: "kapso_setup_link",
      graph_version: KAPSO_GRAPH_VERSION,
    },
  };
  // Select-then-write: the line is keyed by settings->>phone_number_id, which
  // has no unique constraint to upsert on (kapso_whatsapp_lines has one).
  const write = existingId
    ? admin
        .from("tenant_integrations")
        .update(payload)
        .eq("id", existingId)
        .eq("tenant_id", caller.tenantId)
    : admin.from("tenant_integrations").insert(payload);
  const { data: line, error } = await write.select("id").single();
  if (error) {
    throw error;
  }
  return line.id;
}

/** Creates the number's Meta-format Kapso webhook and records its id. */
async function attachWebhook(
  lineId: string,
  phoneNumberId: string,
  caller: Caller,
  deps: KapsoConnectDeps,
  platform: KapsoPlatform,
): Promise<void> {
  const webhookId = await platform.createMetaWebhook(
    phoneNumberId,
    `${deps.supabaseUrl}/functions/v1/meta-whatsapp-webhook`,
    deps.webhookSecret,
  );
  const { error } = await deps.admin
    .from("kapso_whatsapp_lines")
    .update({
      kapso_webhook_id: webhookId,
      updated_at: new Date().toISOString(),
    })
    .eq("integration_id", lineId)
    .eq("tenant_id", caller.tenantId);
  if (error) {
    throw error;
  }
}

/** Removes a line this call created; its kapso_whatsapp_lines row cascades. */
async function removeLine(
  admin: SupabaseClient,
  lineId: string,
  tenantId: string,
): Promise<void> {
  const { error } = await admin
    .from("tenant_integrations")
    .delete()
    .eq("id", lineId)
    .eq("tenant_id", tenantId);
  if (error) {
    console.error("[kapso] line rollback failed", error);
  }
}
