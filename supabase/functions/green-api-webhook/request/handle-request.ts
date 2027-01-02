// green-api-webhook: Green API posts every event of a connected WhatsApp line
// here. Messages are stored in the CRM chat, mirrored to linked team channels,
// handed to Carmen and dispatched to automations; status events store messages
// typed on the phone and sync read receipts.
import { rememberConnectionWid } from "../automation-dispatch.ts";
import type { WebhookMessageClaim } from "../message-claim.ts";
import { handleMessage } from "../message/handle-message.ts";
import { handleOutgoingStatus } from "../outgoing-status/handle-outgoing-status.ts";
import { handleReadStatus } from "../read-status.ts";
import { corsHeaders, jsonResponse } from "../respond.ts";
import { openCall } from "./open-call.ts";
import { readWebhookBody } from "./read-body.ts";
import type { WebhookCall } from "./webhook-call.ts";

/** This delivery's idMessage claim, once the message step has taken it. */
export type ClaimHolder = { current: WebhookMessageClaim | null };

/** Handles one Green API webhook call. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // A bad request is refused before the database is touched.
  const read = await readWebhookBody(req);
  if (!read.ok) {
    return jsonResponse({ error: read.error }, read.status);
  }

  // Released if processing fails so Green API's retry is handled instead of
  // dropped as a duplicate.
  const claim: ClaimHolder = { current: null };

  try {
    const call = await openCall(req, read.body);
    if (call instanceof Response) {
      return call;
    }

    return await routeCall(call, claim);
  } catch (error) {
    console.error("❌ Error in green-api-webhook:", error);
    await claim.current?.release();
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({ error: errorMessage }, 500);
  }
}

/** Sends the call to the step for its webhook type. */
async function routeCall(
  call: WebhookCall,
  claim: ClaimHolder,
): Promise<Response> {
  // 🔁 LOOP GUARD: Green API can mirror API-sent messages back as incoming
  // events in some groups, which made Carmen re-trigger on her own replies.
  // A sender wid equal to our own instance wid is us: ignore the event.
  const { selfWid, senderWid } = call;
  if (call.isIncoming && selfWid && senderWid && senderWid === selfWid) {
    console.log("🔁 Dropping self-echo incoming message from", senderWid);
    return jsonResponse({ received: true, self_echo: true });
  }

  // The tenant's other connections recognise this number's messages as ours.
  await rememberConnectionWid(call.integration, selfWid);

  if (call.typeWebhook === "outgoingMessageStatus") {
    return await handleOutgoingStatus(call);
  }
  if (call.typeWebhook === "incomingMessageStatus") {
    return await handleReadStatus(call);
  }
  if (!call.isIncoming && !call.isOutgoing) {
    return jsonResponse({ received: true });
  }

  return await handleMessage(call, claim);
}
