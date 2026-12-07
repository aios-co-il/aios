/**
 * A private WhatsApp chat on Carmen's line (aios#1624): a message from a phone listed on one of
 * the org's project routes that opens with that route's word ("CTO …", "מיני מי PA …") goes
 * straight to the project. Carmen does not wake and no Carmen session opens; the answer comes
 * back to the same chat. Any other message goes on to Claude Direct's words, then to Carmen.
 */
import type { DbClient } from "../supabase-clients.ts";
import { routeWhatsAppDirect } from "../agent-channel/whatsapp-direct.ts";
import { handOffToProject } from "./hand-off.ts";
import { parseProjectTrigger } from "./match.ts";
import { phoneListed } from "./phones.ts";
import { PROJECT_ROUTE_COLUMNS } from "./route.ts";

/** One private message, as the WhatsApp webhook resolved it. */
export type PrivateMessage = {
  tenantId: string;
  integrationId: string;
  connectionUserId: string | null;
  senderPhone: string;
  messageText: string;
  /** The line's own phone; null when unknown. */
  linePhone: string | null;
  /** Sent from the line's phone. senderPhone is then the recipient, so only a chat with itself counts. */
  outgoing: boolean;
};

/** What the webhook does with the message: nothing, or send the ack and stop. */
type PrivateRouting =
  { handled: false } | { handled: true; provider: string; ack: string };

/** Routes the message to a project or a direct channel; unhandled goes on to Carmen. */
export async function routePrivateMessage(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting> {
  const project = await routePrivateToProject(sb, message);
  const routed = project.handled ? project : await routeWhatsAppDirect(message);
  if (routed.handled && routed.ack) {
    await sendAck(message, routed.ack);
  }
  return routed;
}

/** Sends the ack to the chat; a failed send is logged, the hand-off already happened. */
async function sendAck(message: PrivateMessage, ack: string): Promise<void> {
  const response = await fetch(
    `${Deno.env.get("SUPABASE_URL")}/functions/v1/send-manus-wa-message`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
      },
      body: JSON.stringify({
        integrationId: message.integrationId,
        tenantId: message.tenantId,
        phoneNumber: message.senderPhone,
        senderUserId: message.connectionUserId,
        message: ack,
        // To the route's own listed phone, never a client: kept off client cards.
        sendKind: "staff_alert",
      }),
    },
  ).catch((err: unknown) => {
    console.error("[project-routes] private ack error:", err);
    return null;
  });
  if (response && !response.ok) {
    console.error(`[project-routes] private ack failed: ${response.status}`);
  }
}

/** Hands the message to the project its word names, when its sender is listed there. */
export async function routePrivateToProject(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting> {
  const toItself = phoneListed(message.senderPhone, [message.linePhone ?? ""]);
  if (message.outgoing && !toItself) {
    return { handled: false };
  }
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", message.tenantId)
    .eq("active", true)
    .order("created_at");
  if (error) {
    console.error(
      `[project-routes] private route lookup failed: ${error.message}`,
    );
    return { handled: false };
  }
  const routes = (data ?? []).filter((route) =>
    phoneListed(message.senderPhone, route.allowed_phones),
  );
  const trigger = parseProjectTrigger(message.messageText, routes);
  if (!trigger) {
    return { handled: false };
  }
  const ack = await handOffToProject(sb, {
    route: trigger.route,
    content: trigger.content,
    tenantId: message.tenantId,
    userId: trigger.route.owner_user_id,
    agentId: null,
    callerName: null,
    appConversationId: null,
    replyWhatsapp: {
      surface: "whatsapp",
      tenant_id: message.tenantId,
      automation_id: null,
      connection_user_id: message.connectionUserId,
      chat_id: `${message.senderPhone}@c.us`,
      phone_number: message.senderPhone,
      is_group: false,
    },
  });
  return { handled: true, provider: "project", ack };
}
