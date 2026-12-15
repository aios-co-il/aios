// The chat text of a message a webhook delivered, with a bracketed label for
// media and other types. Voice notes are transcribed instead (voice-note.ts).
import type {
  GreenContactCard,
  GreenMessageData,
} from "../green-api/payload.ts";

/** The message's text, caption or a Hebrew label for its type. */
export function inboundMessageText(messageData: GreenMessageData): string {
  const messageType = messageData.typeMessage;

  if (messageType === "textMessage") {
    return messageData.textMessageData?.textMessage || "";
  } else if (messageType === "extendedTextMessage") {
    return messageData.extendedTextMessageData?.text || "";
  } else if (messageType === "imageMessage") {
    return messageData.fileMessageData?.caption || "[תמונה]";
  } else if (messageType === "videoMessage") {
    return messageData.fileMessageData?.caption || "[וידאו]";
  } else if (messageType === "documentMessage") {
    return (
      messageData.fileMessageData?.caption ||
      `[מסמך: ${messageData.fileMessageData?.fileName || "קובץ"}]`
    );
  } else if (messageType === "templateMessage") {
    const templateData = messageData.templateMessage;
    return (
      templateData?.contentText || templateData?.titleText || "[הודעת תבנית]"
    );
  } else if (messageType === "buttonsMessage") {
    return messageData.buttonsMessage?.contentText || "[הודעת כפתורים]";
  } else if (messageType === "listMessage") {
    return (
      messageData.listMessage?.description ||
      messageData.listMessage?.title ||
      "[הודעת רשימה]"
    );
  } else if (messageType === "contactMessage") {
    return contactCardText(messageData.contactMessageData);
  } else if (messageType === "contactsArrayMessage") {
    const contacts = messageData.contactsArrayMessageData?.contacts || [];
    const contactNames = contacts
      .map((c: GreenContactCard) => c.displayName || "איש קשר")
      .join(", ");
    return `[אנשי קשר: ${contactNames || "מספר אנשי קשר"}]`;
  } else if (messageType === "locationMessage") {
    const locData = messageData.locationMessageData;
    return `[מיקום${locData?.nameLocation ? ": " + locData.nameLocation : ""}]`;
  } else if (messageType === "stickerMessage") {
    return "[סטיקר]";
  } else if (messageType === "reactionMessage") {
    const reaction =
      messageData.reactionMessage?.reaction ||
      messageData.extendedTextMessageData?.text ||
      "👍";
    return `[תגובה: ${reaction}]`;
  } else {
    return `[${messageType}]`;
  }
}

/** A shared contact card: its name and the first phone in its vCard. */
function contactCardText(contactData: GreenContactCard | undefined): string {
  if (!contactData) {
    return "[איש קשר]";
  }
  const displayName = contactData.displayName || "איש קשר";
  const vcard = contactData.vcard || "";
  const phoneMatch = vcard.match(/TEL[^:]*:([+\d\s-]+)/i);
  const phoneFromVcard = phoneMatch ? phoneMatch[1].replace(/\s/g, "") : "";
  return `[איש קשר: ${displayName}${phoneFromVcard ? ` - ${phoneFromVcard}` : ""}]`;
}
