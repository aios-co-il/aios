import { findBySystemPhone } from "./find.ts";
import { saveLeadSubscriberId } from "./lead.ts";
import { addLeadTagUnread, hasLeadTag } from "./tag.ts";

const EXISTING_WA_SUBSCRIBER = "EXISTING_WA_SUBSCRIBER";

function holdsWaId(createResult: any): boolean {
  const createResultStr = JSON.stringify(createResult);
  return (
    createResultStr.includes("wa_id") ||
    createResultStr.includes("WhatsApp ID already exists")
  );
}

/**
 * Looks each phone up once more and links the first match. Any failure on a
 * candidate, the link and the tag included, moves on to the next one.
 */
async function linkOnRetry(
  supabase: any,
  apiKey: string,
  lead: any,
  phoneCandidates: Array<string>,
  tagId: any,
  tenantId: string,
) {
  for (const candidate of phoneCandidates) {
    try {
      const subscriberId = await findBySystemPhone(apiKey, candidate);
      if (!subscriberId) {
        continue;
      }
      await saveLeadSubscriberId(supabase, lead.id, subscriberId, tenantId);
      if (hasLeadTag(tagId)) {
        await addLeadTagUnread(apiKey, subscriberId, tagId);
      }
      return {
        success: true,
        subscriber_id: subscriberId,
        message: "Found existing subscriber on retry, linked to lead",
      };
    } catch {
      // Continue to next candidate
    }
  }
  return null;
}

/**
 * After ManyChat refused the new subscriber: a held wa_id marks the lead and
 * reports it, a retry lookup may still link one, and otherwise the lead is
 * marked for a manual link and the step fails.
 */
export async function handleFailedCreate(
  supabase: any,
  apiKey: string,
  lead: any,
  phoneCandidates: Array<string>,
  tagId: any,
  createResult: any,
  tenantId: string,
) {
  if (holdsWaId(createResult)) {
    await saveLeadSubscriberId(
      supabase,
      lead.id,
      EXISTING_WA_SUBSCRIBER,
      tenantId,
    );
    return {
      success: false,
      subscriber_id: null,
      status: EXISTING_WA_SUBSCRIBER,
      message:
        "המנוי קיים ב-ManyChat אך נוצר דרך וואטסאפ ללא שדה טלפון. יש ליצור Flow ב-ManyChat שמעתיק את whatsapp_phone לשדה phone_number",
    };
  }
  const linked = await linkOnRetry(
    supabase,
    apiKey,
    lead,
    phoneCandidates,
    tagId,
    tenantId,
  );
  if (linked) {
    return linked;
  }
  await saveLeadSubscriberId(supabase, lead.id, "NEEDS_MANUAL_LINK", tenantId);
  throw new Error(
    `שגיאה ביצירת subscriber ב-ManyChat: ${JSON.stringify(createResult)}`,
  );
}
