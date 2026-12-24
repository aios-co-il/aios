// send-chat-message: the chat screen's ManyChat sender. Checks the caller,
// their tenant and the contact's subscriber, sends the text and logs it.
import { serviceClient, userClient } from "../../_shared/supabase-clients.ts";
import { findContact } from "../contact/find-contact.ts";
import { saveSentMessage } from "../contact/save-sent-message.ts";
import { hasTenantAccess } from "../contact/tenant-access.ts";
import { manychatKey } from "../manychat/manychat-key.ts";
import { sendManychatText } from "../manychat/send-text.ts";
import { corsHeaders, reply } from "../respond.ts";
import { readSendRequest } from "./send-request.ts";

const MANYCHAT_HINT =
  "The subscriber ID may be incorrect. Check if you need to use a different ID format or if the subscriber exists in ManyChat.";

/** Sends one chat message through ManyChat. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("❌ Missing Authorization header");
      return reply({ error: "Missing authorization header" }, 401);
    }
    const db = userClient(authHeader);
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await db.auth.getUser(token);
    if (authError || !user) {
      console.error("❌ Authentication failed:", authError);
      return reply({ error: "Unauthorized", details: authError?.message }, 401);
    }
    const request = await readSendRequest(req);
    if ((!request.clientId && !request.leadId) || !request.message) {
      return reply(
        { error: "clientId or leadId, and message are required" },
        400,
      );
    }
    const contact = await findContact(db, request);
    if (contact instanceof Response) {
      return contact;
    }
    const tenantId = contact.tenant_id;
    // A lead without a tenant matches no membership: refused here too.
    if (!(await hasTenantAccess(db, user.id, tenantId)) || !tenantId) {
      return reply({ error: "Access denied" }, 403);
    }
    const subscriberId = contact.manychat_subscriber_id;
    if (!subscriberId) {
      return reply(
        { error: "Contact does not have ManyChat subscriber ID configured" },
        400,
      );
    }
    const apiKey = await manychatKey(serviceClient(), tenantId);
    if (!apiKey) {
      return reply(
        { error: "ManyChat integration not configured for this tenant" },
        400,
      );
    }
    const sent = await sendManychatText(
      apiKey,
      subscriberId,
      request.channel,
      request.message,
    );
    if (!sent.ok) {
      console.error("❌ ManyChat API error:", sent.data);
      console.error("Subscriber ID used:", subscriberId);
      console.error("Contact info:", { id: contact.id, name: contact.name });
      return reply(
        {
          error: "Failed to send message via ManyChat",
          details: sent.data,
          subscriberId,
          hint: MANYCHAT_HINT,
        },
        500,
      );
    }
    await saveSentMessage(db, request, tenantId, user.id, sent.data);
    return reply({ success: true, provider: sent.data });
  } catch (error) {
    console.error("Send chat message error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return reply(
      { error: "Internal server error", details: errorMessage },
      500,
    );
  }
}
