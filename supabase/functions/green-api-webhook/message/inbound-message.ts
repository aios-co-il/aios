// A message webhook (incoming, typed on the phone, or an API send's echo),
// claimed for this delivery and read into the fields every step needs.
import type { AutomationDispatch } from "../automation-dispatch.ts";
import type {
  GreenMessageData,
  GreenSenderData,
} from "../green-api/payload.ts";
import type { WebhookMessageClaim } from "../message-claim.ts";
import type { StoredSendForward } from "../stored-send-forward.ts";

export type InboundMessage = {
  messageData: GreenMessageData;
  senderData: GreenSenderData;
  /** The chat is a group (120363…@g.us). */
  isGroup: boolean;
  /** The chat id's number: the contact's phone, or the group id. */
  phoneNumber: string;
  /** The sender's phone (the participant in a group). */
  sourcePhoneNumber: string | null;
  normalizedPhone: string;
  messageText: string;
  isApiEcho: boolean;
  messageClaim: WebhookMessageClaim;
  /** claimAutomationDispatch's key: dispatched once per tenant, never our own. */
  automationDispatch: AutomationDispatch;
  storedSendForward: StoredSendForward;
};
