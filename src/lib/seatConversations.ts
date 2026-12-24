/** Which stored chats a Command Center seat lists. */
import type { BrainRoute } from "@/lib/agentChannelRouting";
import type { TopicChat } from "@/lib/chatTopics";
import { isMainAgentChat } from "../../supabase/functions/_shared/carmen/main-chat.ts";
import { isSummaryConversation } from "../../supabase/functions/_shared/meeting-summary/conversation-title.ts";

export function conversationMatchesRoute(
  conv: Pick<TopicChat, "brain_route_id" | "routing_mode">,
  route: BrainRoute,
  routes: Array<BrainRoute> = [],
): boolean {
  if (conv.brain_route_id) {
    if (conv.brain_route_id === route.id) {
      return true;
    }
    const owned = routes.find((r) => r.id === conv.brain_route_id);
    if (owned) {
      if (route.route_type === "parliament" || route.slug === "parliament") {
        return owned.route_type === "parliament" || owned.slug === "parliament";
      }
      return owned.slug === route.slug;
    }
  }
  const mode = String(conv.routing_mode || "").toLowerCase();
  if (!mode) {
    // Untagged legacy chats belong to Carmen only.
    return route.slug === "internal" || route.route_type === "internal";
  }
  if (route.route_type === "parliament" || route.slug === "parliament") {
    return mode === "parliament" || mode === "shared";
  }
  if (route.slug === "internal" || route.route_type === "internal") {
    return mode === "internal" || mode === "carmen";
  }
  // routing_mode is stored as route_type ("direct_channel") for every direct seat —
  // without a resolvable brain_route_id we must not leak Cursor↔Grok↔Codex threads.
  if (mode === "direct_channel" || mode === route.route_type) {
    return false;
  }
  if (route.route_type === "model") {
    return mode === route.slug;
  }
  return mode === route.slug || mode === route.provider;
}

/**
 * The chats of this seat. With the main agent alone they are all hers, from
 * earlier brains too, except the automatic meeting summaries.
 */
export function conversationsForRoute(
  items: Array<TopicChat>,
  route: BrainRoute | null,
  routes: Array<BrainRoute> = [],
): Array<TopicChat> {
  if (!route) {
    return items;
  }
  if (isMainAgentChat(routes)) {
    return items.filter((c) => !isSummaryConversation(c.title));
  }
  return items.filter((c) => conversationMatchesRoute(c, route, routes));
}
