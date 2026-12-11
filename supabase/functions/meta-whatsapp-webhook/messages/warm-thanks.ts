// The warming thank-you goes out through send-meta-whatsapp-message from the
// line's owner, at most once per 20 hours per number unless it is an opt-in.
import { DEFAULT_LEAD_THANKS_TEXT } from "../../_shared/meta-whatsapp.ts";
import type { LineChange } from "../request/line-change.ts";
import type { ContactNames, WebhookMessage } from "./webhook-message.ts";

const THANKS_GAP_MS = 20 * 3600 * 1000;

type Warming = { phone: string; isOptIn: boolean; warmEnabled: boolean };

/** Sends the thank-you when due and records when it went out. */
export async function sendThanks(
  change: LineChange,
  item: WebhookMessage,
  warming: Warming,
  contactNames: ContactNames,
): Promise<void> {
  const { integration, settings } = change;
  const { phone, isOptIn } = warming;
  const senderUserId = integration.user_id;
  if (!(await thanksDue(change, warming)) || !senderUserId) {
    return;
  }

  const thanksText =
    String(settings.warm_auto_reply_text ?? DEFAULT_LEAD_THANKS_TEXT).trim() ||
    DEFAULT_LEAD_THANKS_TEXT;
  const thanksRes = await fetch(
    `${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1/send-meta-whatsapp-message`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
      },
      body: JSON.stringify({
        tenantId: integration.tenant_id,
        integrationId: integration.id,
        senderUserId,
        phoneNumber: item.peerPhone,
        message: thanksText,
      }),
    },
  );
  if (!thanksRes.ok) {
    console.error(
      "Warm thanks reply failed",
      await thanksRes.text().catch(() => ""),
    );
    return;
  }
  if (!phone) {
    return;
  }
  await change.admin.from("wa_warm_opt_ins").upsert(
    {
      tenant_id: integration.tenant_id,
      integration_id: integration.id,
      phone,
      contact_name: contactNames.get(item.peerPhone) || null,
      source: isOptIn ? "button" : "inbound_text",
      last_auto_reply_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...(isOptIn ? { opted_in_at: new Date().toISOString() } : {}),
    },
    { onConflict: "tenant_id,integration_id,phone" },
  );
}

/** False when the number got a thank-you in the last 20 hours (not an opt-in). */
async function thanksDue(
  { admin, integration }: LineChange,
  { phone, isOptIn, warmEnabled }: Warming,
): Promise<boolean> {
  const shouldThanks = warmEnabled || isOptIn;
  if (!shouldThanks || !phone) {
    return shouldThanks;
  }
  const { data: prior } = await admin
    .from("wa_warm_opt_ins")
    .select("last_auto_reply_at")
    .eq("tenant_id", integration.tenant_id)
    .eq("integration_id", integration.id)
    .eq("phone", phone)
    .maybeSingle();
  if (!prior?.last_auto_reply_at) {
    return true;
  }
  const age = Date.now() - new Date(prior.last_auto_reply_at).getTime();
  return !(age < THANKS_GAP_MS && !isOptIn);
}
