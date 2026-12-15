import type { ManyChatSendContext } from "./context.ts";
import { createSubscriber } from "./create-subscriber.ts";
import { loadCrmContact } from "./crm-contact.ts";
import { findExistingSubscriber } from "./find-subscriber.ts";

/** The CRM record, then an existing subscriber, then a new one. Throws when none. */
export async function resolveSubscriberId(
  ctx: ManyChatSendContext,
  data: any,
): Promise<string> {
  let subscriberId = await loadCrmContact(ctx, data);
  if (!ctx.contactPhone && data.phone != null && String(data.phone).trim()) {
    ctx.contactPhone = String(data.phone).trim();
  }
  if (!subscriberId) {
    subscriberId = await findExistingSubscriber(ctx);
  }
  let waIdGhostConflict = false;
  if (!subscriberId && ctx.contactPhone) {
    const created = await createSubscriber(ctx, ctx.contactPhone, data);
    subscriberId = created.subscriberId;
    waIdGhostConflict = created.waIdGhostConflict;
  }
  if (subscriberId) {
    return subscriberId;
  }
  if (waIdGhostConflict && ctx.contactPhone) {
    throw new Error(
      `איש הקשר ${ctx.contactPhone} נמחק ב-ManyChat (wa_id תפוס) — לא ניתן לשלוח. ` +
        "שלחו הודעת WhatsApp למספר DMM 77 כדי להירשם מחדש, או מחקו לצמיתות את איש הקשר הישן ב-ManyChat Live Chat.",
    );
  }
  throw new Error(
    "לא נמצא Subscriber ID של ManyChat ולא ניתן היה ליצור subscriber חדש. ודא שלליד יש מספר טלפון תקין",
  );
}
