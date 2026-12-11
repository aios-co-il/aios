// Lead-number warming: a number that sends lead alerts answers inbound
// messages with a thank-you, and a tap on the opt-in button records consent
// (wa_warm_opt_ins) and marks the warming recipient opted in.
import {
  digitsOnly,
  inboundButtonPayload,
  LEAD_OPTIN_BUTTON_PAYLOAD,
  messageText,
} from "../../_shared/meta-whatsapp.ts";
import type { LineChange } from "../request/line-change.ts";
import { sendThanks } from "./warm-thanks.ts";
import type { ContactNames, WebhookMessage } from "./webhook-message.ts";

/** Warms the number; true when Carmen must stay quiet on this message. */
export async function warmLeadNumber(
  change: LineChange,
  item: WebhookMessage,
  contactNames: ContactNames,
): Promise<boolean> {
  const { settings } = change;
  try {
    const warmEnabled = settings.warm_auto_reply_enabled === true;
    const isOptIn = isOptInMessage(change, item);
    if (!(warmEnabled || isOptIn)) {
      return false;
    }

    const phone = digitsOnly(item.peerPhone);
    if (isOptIn && phone) {
      await recordOptIn(change, item, phone, contactNames);
    }
    await sendThanks(
      change,
      item,
      { phone, isOptIn, warmEnabled },
      contactNames,
    );

    // Skip Carmen on lead-alert numbers.
    return settings.warm_suppress_carmen !== false && warmEnabled;
  } catch (warmError) {
    console.error("Warm/opt-in handling failed", warmError);
    return false;
  }
}

/** A tap on the opt-in button, or a text that says it approves leads. */
function isOptInMessage(
  { settings }: LineChange,
  item: WebhookMessage,
): boolean {
  const buttonPayload = inboundButtonPayload(item.message);
  const optinPayload = String(
    settings.warm_optin_button_payload ?? LEAD_OPTIN_BUTTON_PAYLOAD,
  );
  return Boolean(
    (buttonPayload &&
      (buttonPayload === optinPayload ||
        buttonPayload.includes("LEAD_OPTIN") ||
        /מאשר/.test(buttonPayload))) ||
    /מאשר.*ליד|מאשר\/ת קבלת לידים/i.test(messageText(item.message)),
  );
}

/** Records the consent and moves the number's warming recipient to opted_in. */
async function recordOptIn(
  { admin, integration }: LineChange,
  item: WebhookMessage,
  phone: string,
  contactNames: ContactNames,
): Promise<void> {
  await admin.from("wa_warm_opt_ins").upsert(
    {
      tenant_id: integration.tenant_id,
      integration_id: integration.id,
      phone,
      contact_name: contactNames.get(item.peerPhone) || null,
      source: "button",
      opted_in_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,integration_id,phone" },
  );

  await admin
    .from("wa_warm_recipients")
    .update({
      status: "opted_in",
      replied_at: new Date().toISOString(),
      opted_in_at: new Date().toISOString(),
    })
    .eq("tenant_id", integration.tenant_id)
    .eq("phone", phone)
    .in("status", ["sent", "delivered", "read", "pending"]);
}
