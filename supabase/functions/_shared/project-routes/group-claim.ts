/**
 * A WhatsApp group the route's owner brings to a Claude project (aios#1624): the owner adds
 * the Carmen line to a group and writes there with the project's name ("לילו, …"). The group
 * then joins that route's allowed_groups by itself, the owner gets a private note, and from
 * then on every message there reaches the project with its author's name and phone
 * (group.ts). Only a phone in the route's allowed_phones can bring a group; anyone else's
 * message in an unbound group stays with Carmen as before.
 */
import type { DbClient } from "../supabase-clients.ts";
import { resolveCarmenIdentityPhone } from "../carmen/identity-phone.ts";
import { parseProjectTrigger } from "./match.ts";
import { phoneListed } from "./phones.ts";
import { projectHeader } from "./prefix.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";
import { sendWhatsAppAnswer } from "./whatsapp.ts";
import type { GroupMessage } from "./group.ts";

/** The route the owner's message names, when its author owns that route; else null. */
export function claimingRoute(
  text: string,
  authorPhone: string | null,
  routes: ReadonlyArray<ProjectRoute>,
): ProjectRoute | null {
  const named = parseProjectTrigger(text, routes);
  if (!named || !phoneListed(authorPhone, named.route.allowed_phones ?? [])) {
    return null;
  }
  return named.route;
}

/** The note the owner gets privately once the group is bound. */
export function claimNote(route: ProjectRoute, groupName: string): string {
  return `${projectHeader(route.label, route.emoji)}\nחיברתי את הקבוצה "${groupName}" אליי. מעכשיו כל הודעה שם מגיעה אליי עם שם ומספר השולח, ואני עונה שם מהקו הזה.`;
}

/**
 * Binds the group to the route its owner named and returns that route; null when the message
 * claims nothing. The group must be registered once in the org, not blocked, and on no route.
 */
export async function claimGroupForOwner(
  sb: DbClient,
  message: GroupMessage,
): Promise<ProjectRoute | null> {
  const authorPhone = message.authorPhone
    ? (await resolveCarmenIdentityPhone(
        { from: () => sb.from("wa_lid_map") },
        message.authorPhone,
      )) || null
    : null;
  if (!authorPhone) {
    return null;
  }
  const [routes, groups, listed] = await Promise.all([
    sb
      .from("carmen_project_routes")
      .select(PROJECT_ROUTE_COLUMNS)
      .eq("tenant_id", message.tenantId)
      .eq("active", true)
      .eq("purpose", "chat")
      .order("created_at"),
    sb
      .from("whatsapp_groups")
      .select("id, is_blocked, group_name")
      .eq("tenant_id", message.tenantId)
      .eq("group_chat_id", message.groupChatId),
    sb
      .from("carmen_project_routes")
      .select("id")
      .eq("tenant_id", message.tenantId)
      .contains("allowed_groups", [message.groupChatId]),
  ]);
  if (routes.error || groups.error || listed.error) {
    console.error(
      "[project-routes] group claim lookup failed:",
      routes.error?.message ?? groups.error?.message ?? listed.error?.message,
    );
    return null;
  }
  const route = claimingRoute(
    message.messageText,
    authorPhone,
    (routes.data ?? []) as Array<ProjectRoute>,
  );
  const registered = groups.data ?? [];
  if (
    !route ||
    (listed.data ?? []).length > 0 ||
    registered.length !== 1 ||
    registered[0].is_blocked
  ) {
    return null;
  }
  const { error } = await sb.rpc("carmen_project_route_add_group", {
    p_route_id: route.id,
    p_group_chat_id: message.groupChatId,
  });
  if (error) {
    console.error(`[project-routes] group claim failed: ${error.message}`);
    return null;
  }
  console.log(
    `[project-routes] group ${message.groupChatId} bound to ${route.label} by its owner`,
  );
  await sendWhatsAppAnswer(
    sb,
    {
      surface: "whatsapp",
      tenant_id: message.tenantId,
      automation_id: null,
      connection_user_id: message.connectionUserId,
      chat_id: `${authorPhone}@c.us`,
      phone_number: authorPhone,
      is_group: false,
    },
    claimNote(route, registered[0].group_name || message.groupChatId),
  );
  return route;
}
