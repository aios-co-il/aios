import { getPhoneNumberFieldIdMC } from "../phone-field.ts";
import { findSubscriberByCustomFieldMC } from "../subscriber-lookup.ts";
import {
  type CrmContactType,
  type ManyChatSendContext,
  shouldLinkSubscriberToCrm,
} from "./context.ts";
import { isValidSubscriberId } from "../integration.ts";
import { subscriberHasWhatsApp } from "./whatsapp-check.ts";

function verifyPhoneCandidates(phone: string): Array<string> {
  const cleanPhone = phone.replace(/\D/g, "");
  const last9Digits = cleanPhone.slice(-9);
  return [
    ...new Set([
      `+972${last9Digits}`,
      `972${last9Digits}`,
      `0${last9Digits}`,
      cleanPhone,
    ]),
  ];
}

async function fixSavedSubscriberId(
  ctx: ManyChatSendContext,
  savedId: string | null,
  foundId: string,
  type: CrmContactType,
  recordId: string,
): Promise<void> {
  const table = type === "lead" ? "leads" : "clients";
  if (savedId && savedId !== foundId) {
    console.error(
      `🚨 ID MISMATCH ERROR: ${type} ${recordId} - Saved ID: ${savedId}, ManyChat Found ID: ${foundId}`,
    );
    console.error(
      `🔧 AUTO-FIX TRIGGERED: Updating ${type} ${recordId} manychat_subscriber_id from ${savedId} to ${foundId}`,
    );
    if (!shouldLinkSubscriberToCrm(ctx)) {
      return;
    }
    const { error: updateError } = await ctx.supabase
      .from(table)
      .update({ manychat_subscriber_id: foundId })
      .eq("id", recordId);
    if (updateError) {
      console.error(
        `❌ CRITICAL: Failed to fix ${type} ${recordId}:`,
        updateError,
      );
      throw new Error(
        `ID Mismatch detected for ${type} ${recordId}: Saved=${savedId}, Found=${foundId}. Fix failed: ${updateError.message}`,
      );
    }
  } else if (!savedId && shouldLinkSubscriberToCrm(ctx)) {
    await ctx.supabase
      .from(table)
      .update({ manychat_subscriber_id: foundId })
      .eq("id", recordId);
  }
}

/**
 * Looks the subscriber up by the phone_number custom field, so a stale saved
 * id is replaced. Null sends the caller on to the fallback searches.
 */
export async function verifyAndFixSubscriberId(
  ctx: ManyChatSendContext,
  phone: string,
  savedId: string | null,
  type: CrmContactType,
  recordId: string,
): Promise<string | null> {
  const fieldId = await getPhoneNumberFieldIdMC(
    ctx.apiKey,
    ctx.supabase,
    ctx.tenantId,
  );
  if (!fieldId) {
    return isValidSubscriberId(savedId) ? savedId : null;
  }

  const foundId = await findSubscriberByCustomFieldMC(
    ctx.apiKey,
    fieldId,
    verifyPhoneCandidates(phone),
  );
  if (!foundId) {
    return null;
  }
  // A deleted or Messenger-only match would take the tag where nobody sees it.
  if (!(await subscriberHasWhatsApp(ctx.apiKey, foundId))) {
    return null;
  }
  await fixSavedSubscriberId(ctx, savedId, foundId, type, recordId);
  return foundId;
}
