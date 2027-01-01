/** Who answers a WhatsApp group: the org's group connection or the project that lists it. */
import type { DbClient } from "../supabase-clients.ts";
import type { GroupMessage } from "./group.ts";
import { claimGroupForOwner } from "./group-claim.ts";
import { groupConnected } from "./group-connection.ts";
import { PROJECT_ROUTE_COLUMNS, type ProjectRoute } from "./route.ts";

/** Where a group's messages go: the org's group connection, or the project that lists it. */
export type GroupDestination = ProjectRoute | "connection";

/** The destination's name in the logs. */
export function nameOf(destination: GroupDestination): string {
  return destination === "connection"
    ? "the group connection"
    : destination.label;
}

/** Who answers this group: what it is bound to, or the connection its project's owner brings in. */
export async function groupDestination(
  sb: DbClient,
  message: GroupMessage,
): Promise<GroupDestination | null> {
  const bound = await boundDestination(sb, message);
  if (bound) {
    return bound;
  }
  return (await claimGroupForOwner(sb, message)) ? "connection" : null;
}

/** The connection or active route that has this group, when it is registered and not blocked. */
async function boundDestination(
  sb: DbClient,
  message: GroupMessage,
): Promise<GroupDestination | null> {
  const [connected, routes, groups] = await Promise.all([
    groupConnected(sb, message.tenantId, message.groupChatId),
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
  const destination = connected ? "connection" : found[0];
  if (!destination) {
    return null;
  }
  const registered = groups.data ?? [];
  if (registered.length !== 1 || registered[0].is_blocked) {
    console.warn(
      `[project-routes] group ${message.groupChatId} of ${nameOf(destination)} is blocked or not registered once`,
    );
    return null;
  }
  if (destination !== "connection" && found.length > 1) {
    console.warn(
      `[project-routes] group ${message.groupChatId} is listed on ${found.length} routes; using ${destination.label}`,
    );
  }
  return destination;
}
