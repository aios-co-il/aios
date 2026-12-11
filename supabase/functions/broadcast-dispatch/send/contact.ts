// A WhatsApp contact recipient on Manus or Green API, stamped with the client
// it is so the send shows on the client card.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { resolveBroadcastRecipientClientId } from "../recipient-client.ts";
import type { Broadcast, Recipient, SendOutcome } from "../types.ts";
import { invokeEdgeFn, outcome, thrownOutcome } from "./edge-call.ts";
import { greenLine, sendGreenImage } from "./green-image.ts";

/** Sends the contact the message (or image with caption) on its provider. */
export async function sendToContact(
  db: DbClient,
  b: Broadcast,
  r: Recipient,
  body: string,
): Promise<SendOutcome> {
  const senderUserId = b.created_by;
  if (!senderUserId) {
    return { ok: false, error: "missing_created_by" };
  }
  if (!r.phone) {
    return { ok: false, error: "missing_phone" };
  }
  const clientId = await resolveBroadcastRecipientClientId(db, b.tenant_id, r);
  const stamp = { sendKind: "broadcast", sendRef: b.id };
  const recipientStamp = clientId ? { ...stamp, clientId } : stamp;
  try {
    if (b.provider === "manus_wa") {
      const common = {
        phoneNumber: r.phone,
        tenantId: b.tenant_id,
        integrationId: b.integration_id,
        senderUserId,
        ...recipientStamp,
      };
      return b.media_url
        ? outcome(
            await invokeEdgeFn("send-manus-wa-file", {
              ...common,
              imageUrl: b.media_url,
              caption: body,
            }),
          )
        : outcome(
            await invokeEdgeFn("send-manus-wa-message", {
              ...common,
              message: body,
            }),
          );
    }
    if (b.media_url) {
      return await greenContactImage(
        db,
        b,
        r.phone,
        senderUserId,
        body,
        clientId,
      );
    }
    return outcome(
      await invokeEdgeFn("send-green-api-message", {
        phoneNumber: r.phone,
        message: body,
        tenantId: b.tenant_id,
        senderUserId,
        ...recipientStamp,
      }),
    );
  } catch (error) {
    return thrownOutcome(error);
  }
}

/** A Green API image to the contact's chat, logged with the client. */
async function greenContactImage(
  db: DbClient,
  b: Broadcast,
  phone: string,
  senderUserId: string,
  body: string,
  clientId: string | null,
): Promise<SendOutcome> {
  const line = await greenLine(db, b.integration_id);
  if (!line) {
    return { ok: false, error: '{"error":"green_api_not_configured"}' };
  }
  const digits = chatDigits(phone, line.countryCode);
  return await sendGreenImage(
    db,
    line,
    `${digits}@c.us`,
    b.media_url ?? "",
    body,
    {
      tenant_id: b.tenant_id,
      client_id: clientId,
      connection_user_id: senderUserId,
      sent_by_user_id: senderUserId,
      message_text: body || "[תמונה]",
      direction: "outbound",
      channel: "whatsapp",
      provider: "green_api",
      sender_phone: digits,
      send_kind: "broadcast",
      send_ref: b.id,
    },
  );
}

/** The phone as international digits with the line's country code. */
function chatDigits(phone: string, countryCode: string): string {
  let digits = phone.replace(/[^0-9]/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (!digits.startsWith(countryCode)) {
    digits = digits.startsWith("0")
      ? countryCode + digits.slice(1)
      : countryCode + digits;
  }
  return digits;
}
