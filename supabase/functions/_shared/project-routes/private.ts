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
  if (project.handled) {
    return project;
  }
  return await routeWhatsAppDirect(message);
}

/** Hands the message to the project its word names, when its sender is listed there. */
export async function routePrivateToProject(
  sb: DbClient,
  message: PrivateMessage,
): Promise<PrivateRouting> {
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
