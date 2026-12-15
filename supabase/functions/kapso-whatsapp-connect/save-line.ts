// Saves one Kapso number as the organization's `meta_whatsapp` line, lists
// it in kapso_whatsapp_lines (what lets the line use the Kapso key) and
// points the number's Kapso webhook at meta-whatsapp-webhook.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Caller, KapsoConnectDeps } from "./contract.ts";
import type { KapsoPhoneNumber, KapsoPlatform } from "./platform.ts";
import { existingLine } from "./existing-line.ts";
import { writeLine } from "./write-line.ts";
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
    // A line a repeated request has since completed (its webhook is
    // recorded) stays; only a line this call created and nobody finished goes.
    if (!existing && !(await webhookRecorded(admin, lineId, caller.tenantId))) {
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
  // The webhook exists on Kapso now; a failed write is retried once, and a
  // second failure logs the id so it can be recorded by hand.
  for (const attempt of [1, 2]) {
    const { error } = await deps.admin
      .from("kapso_whatsapp_lines")
      .update({
        kapso_webhook_id: webhookId,
        updated_at: new Date().toISOString(),
      })
      .eq("integration_id", lineId)
      .eq("tenant_id", caller.tenantId);
    if (!error) {
      return;
    }
    if (attempt === 2) {
      console.error("[kapso] webhook id not recorded", { webhookId, error });
      throw error;
    }
  }
}

/** Whether another request already recorded this line's Kapso webhook. */
async function webhookRecorded(
  admin: SupabaseClient,
  lineId: string,
  tenantId: string,
): Promise<boolean> {
  const { data } = await admin
    .from("kapso_whatsapp_lines")
    .select("kapso_webhook_id")
    .eq("integration_id", lineId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return Boolean(data?.kapso_webhook_id);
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
