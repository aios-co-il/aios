// 🔁 IDEMPOTENCY: Green API can deliver one message event more than once.
// The idMessage is claimed first (message-claim.ts): a redelivery stops here,
// so the message is stored, mirrored and dispatched once. The chat_messages
// lookup still catches messages stored before the claim existed, and still
// owes an API echo its stored send's team mirror.
import { claimWebhookMessage } from "../message-claim.ts";
import type { ClaimHolder } from "../request/handle-request.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { jsonResponse } from "../respond.ts";
import {
  forwardStoredSend,
  type StoredSendForward,
} from "../stored-send-forward.ts";
import { forwardToTeamChannels } from "../team-forward.ts";
import type { InboundMessage } from "./inbound-message.ts";

type ClaimedMessage = Pick<
  InboundMessage,
  "messageClaim" | "automationDispatch" | "isApiEcho" | "storedSendForward"
>;

/** This delivery's claim, or the duplicate reply that ends it. */
export async function claimMessage(
  call: WebhookCall,
  claim: ClaimHolder,
): Promise<ClaimedMessage | Response> {
  const { supabaseClient, webhookData, tenantId, connectionUserId } = call;
  const incomingIdMessage = webhookData.idMessage;
  const messageClaim = await claimWebhookMessage({
    tenantId,
    integrationId: call.integration.id,
    idMessage: incomingIdMessage,
  });
  claim.current = messageClaim;
  if (messageClaim.duplicate) {
    return jsonResponse({ received: true, duplicate: true });
  }

  const isApiEcho = call.typeWebhook === "outgoingAPIMessageReceived";
  const storedSendForward: StoredSendForward = {
    supabaseClient,
    tenantId,
    connectionUserId,
    idMessage: incomingIdMessage,
    webhookData,
    connectionDisplayName: call.connectionDisplayName,
    forwardToTeamChannels,
  };

  if (incomingIdMessage) {
    const dupQuery = supabaseClient
      .from("chat_messages")
      .select("id, team_forward:raw_provider_data->>team_forward")
      .eq("tenant_id", tenantId);
    const scopedDupQuery =
      connectionUserId === null
        ? dupQuery.is("connection_user_id", null)
        : dupQuery.eq("connection_user_id", connectionUserId);
    const { data: dupMsg, error: dupMsgError } = await scopedDupQuery
      .eq("raw_provider_data->>idMessage", incomingIdMessage)
      .limit(1)
      .maybeSingle();
    if (dupMsgError) {
      console.error("❌ Duplicate message check failed:", dupMsgError);
    }
    if (dupMsg) {
      if (isApiEcho && dupMsg.team_forward === "pending") {
        await forwardStoredSend(storedSendForward);
      }
      await messageClaim.complete();
      return jsonResponse({ received: true, duplicate: true });
    }
  }

  return {
    messageClaim,
    isApiEcho,
    storedSendForward,
    automationDispatch: {
      tenantId,
      typeWebhook: call.typeWebhook ?? "",
      senderWid: call.senderWid,
      idMessage: incomingIdMessage,
    },
  };
}
