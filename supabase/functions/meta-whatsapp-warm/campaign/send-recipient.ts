// Sends one recipient the opt-in template through send-meta-whatsapp-message
// and records the outcome on the recipient row.
import type { Tables } from "../../_shared/database.types.ts";
import type { WarmCall } from "../request/warm-call.ts";
import type { Campaign } from "./campaign-store.ts";

export type WarmRecipient = Tables<"wa_warm_recipients">;
export type SendResult = { phone: string; ok: boolean; error?: string };

/** Sends the template and marks the row sent or failed. */
export async function sendRecipient(
  call: WarmCall,
  campaign: Campaign,
  recipient: WarmRecipient,
): Promise<SendResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const sendRes = await fetch(
    `${supabaseUrl}/functions/v1/send-meta-whatsapp-message`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        tenantId: call.tenantId,
        integrationId: call.integrationId,
        senderUserId: call.integration.user_id || call.user.id,
        phoneNumber: recipient.phone,
        clientId:
          recipient.entity_type === "client" ? recipient.entity_id : null,
        template: {
          name: campaign.optin_template_name,
          language: campaign.optin_template_language,
        },
      }),
    },
  );
  const sendJson = await sendRes.json().catch(() => ({}));
  const attempts = (recipient.attempts || 0) + 1;
  if (sendRes.ok && sendJson?.success) {
    await call.admin
      .from("wa_warm_recipients")
      .update({
        status: "sent",
        provider_message_id: sendJson.messageId ?? null,
        sent_at: new Date().toISOString(),
        attempts,
        error: null,
      })
      .eq("id", recipient.id);
    return { phone: recipient.phone, ok: true };
  }
  await call.admin
    .from("wa_warm_recipients")
    .update({
      status: "failed",
      error: sendJson?.error || `HTTP ${sendRes.status}`,
      attempts,
    })
    .eq("id", recipient.id);
  return { phone: recipient.phone, ok: false, error: sendJson?.error };
}

/** Waits the campaign's random spacing, at most 8 s inside the function. */
export async function spaceSends(campaign: Campaign) {
  const min = campaign.throttle_min_seconds || 25;
  const max = Math.max(min, campaign.throttle_max_seconds || 45);
  const waitMs = (min + Math.floor(Math.random() * (max - min + 1))) * 1000;
  // The UI spaces the batches; one call never waits the full spacing.
  await new Promise((r) => setTimeout(r, Math.min(waitMs, 8000)));
}
