// The parts of a Green API webhook call green-api-webhook reads. The body is
// untrusted JSON: every field may be missing. The types stay JSON-shaped so
// a payload can be stored in raw_provider_data as it came.
import type { Json } from "../../_shared/database.types.ts";

export type GreenFileData = {
  downloadUrl?: string;
  caption?: string;
  fileName?: string;
};

export type GreenContactCard = { displayName?: string; vcard?: string };

export type GreenMessageData = {
  typeMessage?: string;
  textMessage?: string;
  caption?: string;
  fileName?: string;
  textMessageData?: { textMessage?: string };
  extendedTextMessageData?: { text?: string };
  extendedTextMessage?: { text?: string };
  fileMessageData?: GreenFileData;
  templateMessage?: { contentText?: string; titleText?: string };
  buttonsMessage?: { contentText?: string };
  listMessage?: { description?: string; title?: string };
  contactMessageData?: GreenContactCard;
  contactsArrayMessageData?: { contacts?: Array<GreenContactCard> };
  locationMessageData?: { nameLocation?: string };
  reactionMessage?: { reaction?: string };
};

export type GreenSenderData = {
  chatId: string;
  sender?: string;
  senderName?: string;
  chatName?: string;
};

export type GreenWebhook = {
  typeWebhook?: string;
  idMessage?: string;
  instanceData?: { idInstance?: string | number; wid?: string };
  senderData: GreenSenderData;
  messageData: GreenMessageData;
  /** Status webhooks name the chat and the message at the top level. */
  chatId?: string;
  sendByApi?: boolean;
  status?: string;
  /** Voice-note result, stashed for the stored row (voice-note.ts). */
  _voiceResolve?: Json;
};
