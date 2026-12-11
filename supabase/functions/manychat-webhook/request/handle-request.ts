// manychat-webhook: ManyChat posts a subscriber's message event; it is saved
// as a chat row of the client it belongs to.
import { serviceClient } from "../../_shared/supabase-clients.ts";
import { findClient, type Subscriber } from "../contact/find-client.ts";
import {
  isOutboundEvent,
  type ManyChatPayload,
  saveManyChatMessage,
} from "../message/save-message.ts";
import { corsHeaders, reply } from "../respond.ts";
import { signatureAccepted } from "./signature.ts";

/** Serves one webhook request. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    return await receive(req);
  } catch (error) {
    console.error("ManyChat webhook error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return reply(
      { error: "Internal server error", details: errorMessage },
      500,
    );
  }
}

/** The checks, the contact lookup and the saved row of one event. */
async function receive(req: Request): Promise<Response> {
  const admin = serviceClient();
  const bodyText = await req.text();
  if (!(await signatureAccepted(req, bodyText))) {
    return reply({ error: "Invalid signature" }, 403);
  }
  let payload: ManyChatPayload;
  try {
    payload = JSON.parse(bodyText);
  } catch (parseError) {
    console.error("❌ JSON parse error:", parseError);
    return reply(
      {
        error: "Invalid JSON",
        received: bodyText.substring(0, 100),
        parseError:
          parseError instanceof Error ? parseError.message : "Unknown error",
      },
      400,
    );
  }
  const subscriber = payload.subscriber;
  if (!subscriber || !subscriber.id) {
    console.error("Invalid payload: missing subscriber.id");
    return reply({ error: "Invalid payload: missing subscriber.id" }, 400);
  }
  const client = await findClient(
    admin,
    subscriber as Subscriber,
    payload.phone,
  );
  if (!client) {
    console.error("❌ No client or lead found for subscriber:", subscriber.id);
    return reply({
      error: "Contact not found",
      received: true,
      note: "Make sure the contact exists with a matching phone number",
    });
  }
  const saveError = await saveManyChatMessage(admin, client, payload);
  if (saveError) {
    console.error("Error saving message:", saveError);
    return reply({ error: "Failed to save message", details: saveError }, 500);
  }
  return reply({
    received: true,
    direction: isOutboundEvent(payload) ? "outbound" : "inbound",
  });
}
