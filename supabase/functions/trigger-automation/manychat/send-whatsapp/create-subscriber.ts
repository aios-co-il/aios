import {
  ensureManyChatPhoneCustomFieldMC,
  getPhoneNumberFieldIdMC,
  setPhoneCustomFieldMC,
} from "../phone-field.ts";
import { extractManyChatWaIdFromCreateError } from "../subscriber-lookup.ts";
import { findSubscriberByWhatsAppPhoneMC } from "../whatsapp-subscriber.ts";
import {
  type ManyChatSendContext,
  persistManychatSubscriberId,
  shouldLinkSubscriberToCrm,
} from "./context.ts";
import { MANYCHAT_BASE_URL } from "../integration.ts";

export interface CreatedSubscriber {
  subscriberId: string | null;
  /** ManyChat holds the wa_id on a deleted contact we cannot find. */
  waIdGhostConflict: boolean;
}

function createSubscriberBody(
  ctx: ManyChatSendContext,
  data: any,
  last9Digits: string,
) {
  // Both whatsapp_phone and phone, so findBySystemField can find it later;
  // phone needs has_opt_in_sms and a consent phrase.
  return {
    first_name:
      ctx.contactRecord?.contact_name ||
      data?.client_name ||
      data?.contact_name ||
      "Unknown",
    whatsapp_phone: "+972" + last9Digits,
    phone: `972${last9Digits}`,
    has_opt_in_sms: true,
    // Some ManyChat accounts deny importing email. Don't attempt it here.
    has_opt_in_email: false,
    consent_phrase: "אני מאשר קבלת הודעות ודיוור פרסומי",
  };
}

function isExistingWaIdError(createResult: any): boolean {
  const errStr = JSON.stringify(createResult);
  return (
    errStr.includes("wa_id") ||
    errStr.includes("WhatsApp ID already exists") ||
    /already exists/i.test(errStr)
  );
}

async function markExistingWaSubscriber(ctx: ManyChatSendContext) {
  if (!shouldLinkSubscriberToCrm(ctx) || !ctx.contactRecord?.id) {
    return;
  }
  if (ctx.contactType !== "lead" && ctx.contactType !== "client") {
    return;
  }
  await ctx.supabase
    .from(ctx.contactType === "lead" ? "leads" : "clients")
    .update({ manychat_subscriber_id: "EXISTING_WA_SUBSCRIBER" })
    .eq("id", ctx.contactRecord.id);
}

/**
 * After a wa_id conflict, finds the subscriber that holds the number. Writes
 * into `result` as it goes, so a later failure keeps what was found.
 */
async function recoverExistingSubscriber(
  ctx: ManyChatSendContext,
  contactPhone: string,
  createResult: any,
  result: CreatedSubscriber,
): Promise<void> {
  const fieldId = await getPhoneNumberFieldIdMC(
    ctx.apiKey,
    ctx.supabase,
    ctx.tenantId,
  );
  const waIdDigits = extractManyChatWaIdFromCreateError(createResult);
  const recoverPhone = waIdDigits ? `972${waIdDigits.slice(-9)}` : contactPhone;
  result.subscriberId = await findSubscriberByWhatsAppPhoneMC(
    ctx.apiKey,
    fieldId,
    recoverPhone,
  );
  if (!result.subscriberId) {
    result.waIdGhostConflict = true;
    await markExistingWaSubscriber(ctx);
    return;
  }
  await ensureManyChatPhoneCustomFieldMC(
    ctx.apiKey,
    result.subscriberId,
    recoverPhone,
  );
  await persistManychatSubscriberId(ctx, result.subscriberId);
}

/**
 * Creates the WhatsApp subscriber, or recovers the one that holds the number.
 * A thrown error is logged and the result keeps whatever was set before it.
 */
export async function createSubscriber(
  ctx: ManyChatSendContext,
  contactPhone: string,
  data: any,
): Promise<CreatedSubscriber> {
  const result: CreatedSubscriber = {
    subscriberId: null,
    waIdGhostConflict: false,
  };
  const last9Digits = contactPhone.replace(/\D/g, "").slice(-9);
  const whatsappPhone = "+972" + last9Digits;
  try {
    const createResponse = await fetch(
      `${MANYCHAT_BASE_URL}/subscriber/createSubscriber`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ctx.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(createSubscriberBody(ctx, data, last9Digits)),
      },
    );
    const createResult = await createResponse.json();
    if (createResult.status === "success" && createResult.data?.id) {
      const subscriberId: string = createResult.data.id.toString();
      result.subscriberId = subscriberId;
      await setPhoneCustomFieldMC(ctx.apiKey, subscriberId, whatsappPhone);
      await persistManychatSubscriberId(ctx, subscriberId);
      return result;
    }
    console.error("Failed to create subscriber:", createResult);
    if (isExistingWaIdError(createResult)) {
      await recoverExistingSubscriber(ctx, contactPhone, createResult, result);
    }
  } catch (createError) {
    console.error("Error creating subscriber:", createError);
  }
  return result;
}
