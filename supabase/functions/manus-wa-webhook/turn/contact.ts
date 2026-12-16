import { pickInboundLidDigits } from "../../_shared/carmen-private-routing.ts";
import type { JsonRecord } from "../payload/pick-obj.ts";
import { normalizePhone } from "../payload/phone.ts";
import type { ManusPayload } from "../payload/types.ts";

/**
 * Who the message is with and which way it went. The LID stages below
 * correct the counterpart and the direction as they learn more.
 */
export type Contact = {
  fromRaw: string;
  toRaw: string;
  chatIdRaw: string;
  isGroup: boolean;
  isLidEvent: boolean;
  inboundLidDigits: string;
  myPhone: string;
  fromDigits: string;
  fromMeFlag: boolean;
  isOutgoingFromPhone: boolean;
  sourcePhoneNumber: string;
  counterpartPhone: string;
  /** The counterpart's last nine digits, for the client and lead lookup. */
  normalized: string;
  lidAutoResolved: boolean;
  pairedFromGreenApi: boolean;
};

/** The contact as the payload states it, before any LID is resolved. */
export function readContact(
  payload: ManusPayload,
  settings: JsonRecord,
): Contact {
  const fromRaw = String(payload.from || "");
  const toRaw = String(payload.to || "");
  const chatIdRaw = String(payload.chatId || "");
  const senderLidRaw = String(payload.senderLid || "");
  const isGroup =
    fromRaw.endsWith("@g.us") ||
    toRaw.endsWith("@g.us") ||
    chatIdRaw.endsWith("@g.us");

  // LID detection: Manus often delivers `from` as bare digits but flags the chat as
  // `@lid` via `chatId` (or includes a `senderLid`). Treat any of these as LID so the
  // pairing/resolution blocks below actually fire.
  const isLidEvent =
    fromRaw.endsWith("@lid") ||
    chatIdRaw.endsWith("@lid") ||
    (!!senderLidRaw &&
      senderLidRaw.replace(/\D/g, "") === fromRaw.replace(/\D/g, ""));

  // The LID only ever comes from LID-bearing fields. Manus commonly delivers the
  // sender's REAL phone in `from` / `senderPhone` while marking the chat `@lid`,
  // so deriving the LID from `from` keyed wa_lid_map by a real phone number.
  const inboundLidDigits = pickInboundLidDigits({
    fromRaw,
    chatIdRaw,
    senderLidRaw,
  });

  // Outbound detection: prefer explicit flags from Manus, then fall back to phone comparison
  const myPhone = (settings.phone_number || "").toString().replace(/\D/g, "");
  const fromDigits = fromRaw.split("@")[0].replace(/\D/g, "");
  const fromMeFlag =
    payload.fromMe === true ||
    payload.fromMe === "true" ||
    payload.direction === "outgoing" ||
    payload.direction === "outbound";
  const isOutgoingFromPhone =
    fromMeFlag || (!!myPhone && fromDigits === myPhone);
  const counterpartRaw = isOutgoingFromPhone ? toRaw : fromRaw;
  const counterpartPhone = counterpartRaw.split("@")[0];
  return {
    fromRaw,
    toRaw,
    chatIdRaw,
    isGroup,
    isLidEvent,
    inboundLidDigits,
    myPhone,
    fromDigits,
    fromMeFlag,
    isOutgoingFromPhone,
    sourcePhoneNumber: isOutgoingFromPhone ? fromDigits : myPhone,
    counterpartPhone,
    normalized: normalizePhone(counterpartPhone),
    lidAutoResolved: false,
    pairedFromGreenApi: false,
  };
}

/** Points the contact at a resolved phone. */
export function setCounterpart(contact: Contact, phone: string): void {
  contact.counterpartPhone = phone;
  contact.normalized = normalizePhone(phone);
}
