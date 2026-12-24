/** The short answer the private-chat routing sends back to the chat (private.ts). */
import { postManusWaSend, senderAccepted } from "../whatsapp/manus-send.ts";
import type { PrivateMessage } from "./private.ts";

/**
 * Sends the ack to the chat; a failed send is logged, the hand-off already happened. It goes out
 * as the line's user, or as [fallbackUserId] on a line that belongs to no user.
 */
export async function sendAck(
  message: PrivateMessage,
  ack: string,
  fallbackUserId: string | null,
): Promise<void> {
  // To the route's own listed phone, never a client: kept off client cards.
  const outcome = await postManusWaSend("staff_alert", {
    integrationId: message.integrationId,
    tenantId: message.tenantId,
    phoneNumber: message.senderPhone,
    senderUserId: message.connectionUserId ?? fallbackUserId,
    message: ack,
  });
  if (!senderAccepted(outcome)) {
    console.error(
      `[project-routes] private ack failed: ${outcome.httpStatus ?? "-"} ${outcome.error ?? ""}`,
    );
  }
}
