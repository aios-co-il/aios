import { getPhoneNumberFieldIdMC } from "../phone-field.ts";
import { extractSubscriberId } from "../subscriber-lookup.ts";
import { findSubscriberByWhatsAppPhoneMC } from "../whatsapp-subscriber.ts";
import {
  type ManyChatSendContext,
  persistManychatSubscriberId,
} from "./context.ts";
import { MANYCHAT_BASE_URL } from "../integration.ts";

function systemPhoneFormats(contactPhone: string): Array<string> {
  const cleanPhone = contactPhone.replace(/\D/g, "");
  return [
    ...new Set([
      cleanPhone,
      cleanPhone.slice(-9),
      "972" + cleanPhone.slice(-9),
      "0" + cleanPhone.slice(-9),
    ]),
  ];
}

/**
 * findBySystemField takes only phone and email (wa_id and whatsapp_phone
 * return 400), so each phone format is tried in turn.
 */
async function findBySystemPhone(
  ctx: ManyChatSendContext,
  contactPhone: string,
): Promise<string | null> {
  for (const phoneFormat of systemPhoneFormats(contactPhone)) {
    const searchUrl = `${MANYCHAT_BASE_URL}/subscriber/findBySystemField?phone=${encodeURIComponent(phoneFormat)}`;
    const searchResponse = await fetch(searchUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${ctx.apiKey}`,
        "Content-Type": "application/json",
      },
    });
    if (!searchResponse.ok) {
      await searchResponse.text();
      continue;
    }
    const foundId = extractSubscriberId(await searchResponse.json());
    if (foundId) {
      await persistManychatSubscriberId(ctx, foundId);
      return foundId;
    }
  }
  return null;
}

/** Finds an existing subscriber by system phone, then by the phone custom field. */
export async function findExistingSubscriber(
  ctx: ManyChatSendContext,
): Promise<string | null> {
  if (!ctx.contactPhone) {
    return null;
  }
  const bySystemPhone = await findBySystemPhone(ctx, ctx.contactPhone);
  if (bySystemPhone) {
    return bySystemPhone;
  }
  const fieldId = await getPhoneNumberFieldIdMC(
    ctx.apiKey,
    ctx.supabase,
    ctx.tenantId,
  );
  const byField = await findSubscriberByWhatsAppPhoneMC(
    ctx.apiKey,
    fieldId,
    ctx.contactPhone,
  );
  if (byField) {
    await persistManychatSubscriberId(ctx, byField);
  }
  return byField;
}
