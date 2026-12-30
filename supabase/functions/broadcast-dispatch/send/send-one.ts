// Sends one recipient its rendered message by the broadcast's channel and
// the recipient's kind.
import { unsubscribeUrl } from "../../_shared/broadcast/blacklist.ts";
import { whatsappMailingFooter } from "../../_shared/broadcast/unsubscribe-mode.ts";
import { appOrigin } from "../../_shared/carmen/skin-gallery.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type {
  Broadcast,
  Recipient,
  SendOutcome,
  UnsubscribeOffer,
} from "../types.ts";
import { sendToContact } from "./contact.ts";
import { sendEmail } from "./email.ts";
import { sendToGroup } from "./group.ts";
import { messageBody, recipientVars } from "./recipient-vars.ts";

/** Email, a WhatsApp group, or a WhatsApp contact. */
export async function sendOne(
  db: DbClient,
  b: Broadcast,
  r: Recipient,
  offer: UnsubscribeOffer,
): Promise<SendOutcome> {
  const vars = recipientVars(r);
  // Unsubscribe links open the app page (APP_URL); production when unset.
  const appUrl = appOrigin(null, Deno.env.get("APP_URL"));
  const unsubUrl = unsubscribeUrl(appUrl, offer.tenantSlug, r.id);
  if (b.channel === "email") {
    return await sendEmail(b, r, vars, unsubUrl);
  }
  const body = messageBody(
    b,
    r,
    vars,
    whatsappMailingFooter(offer.whatsappMode, unsubUrl),
  );
  if (r.entity_type === "wa_group") {
    return await sendToGroup(db, b, r, body);
  }
  return await sendToContact(db, b, r, body);
}
