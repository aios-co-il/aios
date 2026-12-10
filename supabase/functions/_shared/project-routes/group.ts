/**
 * A WhatsApp group bound to a Claude project (aios#1624): every message a person writes there
 * goes to that project's session, without Carmen, and the project's answers return to the group.
 * The route's owner binds the group in carmen_project_routes.allowed_groups.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { CarmenWaNotify } from "../carmen-session-identity.ts";
import { whatsAppProjectConversation } from "./conversation.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";
import { sendToProject } from "./send.ts";
import { sendWhatsAppAnswer } from "./whatsapp.ts";
import { resolveGroupSender, senderLabel } from "./group-sender.ts";
import { fingerprintText, isRepeatGroupTurn } from "../group-repeat/claim.ts";
import { findCarmenSessionAutomation } from "../carmen.ts";

/** One group message, as the WhatsApp webhook resolved it. */
export type GroupMessage = {
  tenantId: string;
  /** The WhatsApp line the message arrived on, whose Carmen automation sends the answers. */
  integrationId: string | null;
  connectionUserId: string | null;
  groupChatId: string;
  authorPhone: string | null;
  senderName: string | null;
  messageText: string;
};

/**
 * Sends the message to the project its group is bound to. True when the group belongs to a
 * project, so Carmen stays out of the turn; false when it does not, or the lookup failed.
 */
export async function routeGroupToProject(
  sb: DbClient,
  message: GroupMessage,
): Promise<boolean> {
  const text = message.messageText.trim();
  if (!text) {
    return false;
  }
  const route = await groupRoute(sb, message);
  if (!route) {
    return false;
  }
  const repeat = await isRepeatGroupTurn(sb, "carmen_project_group", {
    tenantId: message.tenantId,
    parts: [
      message.groupChatId,
      message.authorPhone || message.senderName || "unknown",
      fingerprintText(text),
    ],
  });
  if (repeat) {
    return true;
  }
  try {
    await forward(sb, route, message, text);
  } catch (error) {
    console.error(
      `[project-routes] group message to ${route.label} failed:`,
      error instanceof Error ? error.message : String(error),
    );
  }
  return true;
}

/** The active route that lists this group and whose group is registered and not blocked. */
async function groupRoute(
  sb: DbClient,
  message: GroupMessage,
): Promise<ProjectRoute | null> {
  const [routes, groups] = await Promise.all([
    sb
      .from("carmen_project_routes")
      .select(PROJECT_ROUTE_COLUMNS)
      .eq("tenant_id", message.tenantId)
      .eq("active", true)
      .contains("allowed_groups", [message.groupChatId])
      .order("created_at"),
    sb
      .from("whatsapp_groups")
      .select("id, is_blocked")
      .eq("tenant_id", message.tenantId)
      .eq("group_chat_id", message.groupChatId),
  ]);
  if (routes.error || groups.error) {
    console.error(
      "[project-routes] group route lookup failed:",
      routes.error?.message ?? groups.error?.message,
    );
    return null;
  }
  const found = routes.data ?? [];
  if (found.length === 0) {
    return null;
  }
  const registered = groups.data ?? [];
  if (registered.length !== 1 || registered[0].is_blocked) {
    console.warn(
      `[project-routes] group ${message.groupChatId} listed on ${found[0].label} is blocked or not registered once`,
    );
    return null;
  }
  if (found.length > 1) {
    console.warn(
      `[project-routes] group ${message.groupChatId} is listed on ${found.length} routes; using ${found[0].label}`,
    );
  }
  return found[0];
}

/** Saves the message in the owner's conversation with the project and sends it there. */
async function forward(
  sb: DbClient,
  route: ProjectRoute,
  message: GroupMessage,
  text: string,
): Promise<void> {
  const sender = await resolveGroupSender(sb, {
    tenantId: message.tenantId,
    authorPhone: message.authorPhone,
    senderName: message.senderName,
  });
  const who = senderLabel(sender);
  const content = `${who}: ${text}`;
  const conversationId = await whatsAppProjectConversation(sb, {
    tenantId: message.tenantId,
    userId: route.owner_user_id,
    agentId: null,
    route,
    content,
  });
  const replyWhatsapp = await groupReplyTarget(
    sb,
    message,
    sender.phone ?? (message.authorPhone || null),
  );
  const result = await sendToProject(sb, {
    route,
    content,
    tenantId: message.tenantId,
    userId: route.owner_user_id,
    conversationId,
    callerName: who,
    replyWhatsapp,
  });
  console.log(
    `[project-routes] group ${message.groupChatId} → ${route.label} request ${result.requestId ?? "-"}: ${result.status}${result.error ? ` (${result.error})` : ""}`,
  );
  if (result.status === "failed" || result.status === "parked") {
    await sendWhatsAppAnswer(
      sb,
      replyWhatsapp,
      result.status === "parked"
        ? `⏳ ההודעה ל-${route.label} נשמרה ותישלח ברגע שהפרויקט יתחבר מחדש.`
        : `לא הצלחתי להעביר ל-${route.label} כרגע. נסו שוב בעוד רגע.`,
    );
  }
}

/**
 * Where the project's answers go: the group, through the Carmen automation of the line the
 * message arrived on. The automation is resolved now, while that line is known: a reply looked up
 * later without it skips every automation pinned to a line and finds none for the group.
 */
export async function groupReplyTarget(
  sb: DbClient,
  message: GroupMessage,
  authorPhone: string | null,
): Promise<CarmenWaNotify> {
  const automation = await findCarmenSessionAutomation(
    sb,
    message.tenantId,
    message.integrationId,
    {
      isGroup: true,
      chatId: message.groupChatId,
      phoneNumber: authorPhone,
    },
  );
  if (!automation) {
    console.warn(
      `[project-routes] no Carmen automation serves group ${message.groupChatId} on its line`,
    );
  }
  return {
    surface: "whatsapp",
    tenant_id: message.tenantId,
    automation_id: automation?.id ?? null,
    connection_user_id: message.connectionUserId,
    chat_id: message.groupChatId,
    phone_number: authorPhone,
    is_group: true,
  };
}
