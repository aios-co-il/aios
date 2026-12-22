/**
 * A WhatsApp group bound to a Claude project (aios#1624) in carmen_project_routes.allowed_groups:
 * every message a person writes there goes to that project's session, without Carmen, and the
 * project's answers return to the group.
 */
import type { DbClient } from "../supabase-clients.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";
import { handOffOutcome } from "./hand-off.ts";
import { isVoiceNoteText } from "./match.ts";
import { resolveGroupSender, senderLabel } from "./group-sender.ts";
import { fingerprintText, isRepeatGroupTurn } from "../group-repeat/claim.ts";
import { groupReplyTarget } from "./group-reply.ts";
import { markGroupSeen, settleGroupMessage } from "./group-ack.ts";
import type { InboundMessage } from "./inbound.ts";
import { claimGroupForOwner } from "./group-claim.ts";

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
  /** The message's own handle: 👀 when it arrives, then ✅/❌ once the project has it. */
  inbound?: InboundMessage | null;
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
  // An unbound group joins the route whose owner names it there (group-claim.ts).
  const route =
    (await groupRoute(sb, message)) ?? (await claimGroupForOwner(sb, message));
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
  markGroupSeen(message.inbound);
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
      // The meeting-summary route (aios#1769) never takes chat.
      .eq("purpose", "chat")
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

/**
 * Hands the message to the project the way a private chat does (hand-off.ts), with the group as
 * the answer's chat, then settles its reaction or receipt.
 */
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
    ownerPhones: route.allowed_phones ?? [],
  });
  const who = senderLabel(sender);
  const replyWhatsapp = await groupReplyTarget(
    sb,
    message,
    sender.phone ?? (message.authorPhone || null),
  );
  console.log(`[project-routes] group ${message.groupChatId} → ${route.label}`);
  const outcome = await handOffOutcome(sb, {
    route,
    content: `${who}: ${text}`,
    tenantId: message.tenantId,
    userId: route.owner_user_id,
    agentId: null,
    callerName: who,
    groupSenderRole: sender.role,
    appConversationId: null,
    replyWhatsapp,
    voiceNote: isVoiceNoteText(text),
  });
  await settleGroupMessage(sb, route, replyWhatsapp, message.inbound, outcome);
}
