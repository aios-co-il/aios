// The chat text of a message Green API returned from getMessage (a message
// typed on the phone), with a bracketed label for media and other types.
import type {
  GreenContactCard,
  GreenMessageData,
} from "./green-api/payload.ts";

/** The message's text, caption or a Hebrew label for its type. */
export function extractMessageText(
  messageData: GreenMessageData,
  typeMessage: string,
): string {
  if (typeMessage === "textMessage") {
    return (
      messageData?.textMessageData?.textMessage ||
      messageData?.textMessage ||
      ""
    );
  } else if (typeMessage === "extendedTextMessage") {
    return (
      messageData?.extendedTextMessageData?.text ||
      messageData?.extendedTextMessage?.text ||
      ""
    );
  } else if (typeMessage === "imageMessage") {
    return (
      messageData?.fileMessageData?.caption || messageData?.caption || "[תמונה]"
    );
  } else if (typeMessage === "videoMessage") {
    return (
      messageData?.fileMessageData?.caption || messageData?.caption || "[וידאו]"
    );
  } else if (typeMessage === "audioMessage") {
    return "[הודעת קול · transcription_failed]";
  } else if (typeMessage === "documentMessage") {
    return (
      messageData?.fileMessageData?.caption ||
      `[מסמך: ${messageData?.fileMessageData?.fileName || messageData?.fileName || "קובץ"}]`
    );
  } else if (typeMessage === "templateMessage") {
    const templateData = messageData?.templateMessage;
    return (
      templateData?.contentText || templateData?.titleText || "[הודעת תבנית]"
    );
  } else if (typeMessage === "buttonsMessage") {
    return messageData?.buttonsMessage?.contentText || "[הודעת כפתורים]";
  } else if (typeMessage === "listMessage") {
    return (
      messageData?.listMessage?.description ||
      messageData?.listMessage?.title ||
      "[הודעת רשימה]"
    );
  } else if (typeMessage === "contactMessage") {
    const contactData = messageData?.contactMessageData;
    if (contactData) {
      const displayName = contactData.displayName || "איש קשר";
      const vcard = contactData.vcard || "";
      const phoneMatch = vcard.match(/TEL[^:]*:([+\d\s-]+)/i);
      const phoneFromVcard = phoneMatch ? phoneMatch[1].replace(/\s/g, "") : "";
      return `[איש קשר: ${displayName}${phoneFromVcard ? ` - ${phoneFromVcard}` : ""}]`;
    }
    return "[איש קשר]";
  } else if (typeMessage === "contactsArrayMessage") {
    const contacts = messageData?.contactsArrayMessageData?.contacts || [];
    const contactNames = contacts
      .map((c: GreenContactCard) => c.displayName || "איש קשר")
      .join(", ");
    return `[אנשי קשר: ${contactNames || "מספר אנשי קשר"}]`;
  } else if (typeMessage === "locationMessage") {
    const locData = messageData?.locationMessageData;
    return `[מיקום${locData?.nameLocation ? ": " + locData.nameLocation : ""}]`;
  } else if (typeMessage === "stickerMessage") {
    return "[סטיקר]";
  } else if (typeMessage === "reactionMessage") {
    const reaction =
      messageData?.reactionMessage?.reaction ||
      messageData?.extendedTextMessageData?.text ||
      "👍";
    return `[תגובה: ${reaction}]`;
  } else {
    return `[${typeMessage}]`;
  }
}
