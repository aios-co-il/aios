/**
 * A WhatsApp group a project's owner brings to Claude (aios#1624): the owner adds the Carmen line
 * to a group and writes there with the project's name ("לילו, …"). The group then joins the org's
 * group connection (group-connection.ts), never the project itself, whose session also serves its
 * owner's private requests. The owner gets a private note. Only a phone in the route's
 * allowed_phones can bring a group; anyone else's message in an unbound group stays with Carmen,
 * and so does every message in an org without a group connection.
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

/** The note the owner gets privately once the group is connected. */
export function claimNote(route: ProjectRoute, groupName: string): string {
  return `${projectHeader(route.label, route.emoji)}\nחיברתי את הקבוצה "${groupName}". מעכשיו כל הודעה שם מקבלת תשובה מהקו הזה, לפי מה שנכתב בקבוצה בלבד. המידע הפרטי שלך לא זמין שם.`;
}

/**
 * Adds the group to the org's connection when a route's owner names their project in it. False
 * when the message claims nothing or the org has no connection. The group must be registered once
 * in the org, not blocked, and on no route.
 */
export async function claimGroupForOwner(
  sb: DbClient,
  message: GroupMessage,
): Promise<boolean> {
  const authorPhone = message.authorPhone
    ? (await resolveCarmenIdentityPhone(
        { from: () => sb.from("wa_lid_map") },
        message.authorPhone,
      )) || null
    : null;
  if (!authorPhone) {
    return false;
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
    return false;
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
    return false;
  }
  const { data: added, error } = await sb.rpc("claude_group_chat_claim", {
    p_tenant_id: message.tenantId,
    p_group_chat_id: message.groupChatId,
  });
  if (error) {
    console.error(`[project-routes] group claim failed: ${error.message}`);
    return false;
  }
  if (!added) {
    return false;
  }
  console.log(
    `[project-routes] group ${message.groupChatId} connected by the owner of ${route.label}`,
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
  return true;
}
