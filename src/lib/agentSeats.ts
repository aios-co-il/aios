import { carmenCharacterImage } from "@/assets/carmenCharacterImage";
import {
  DEFAULT_BRAIN_SLUG,
  routeForRestoredChat,
  type BrainRoute,
} from "@/lib/agentChannelRouting";
import type { TopicChat } from "@/lib/chatTopics";
import { isMainAgentChat } from "../../supabase/functions/_shared/carmen/main-chat.ts";

export type AgentSeatKey =
  | "shared"
  | "carmen"
  | "cursor"
  | "grok"
  | "codex"
  | "claude"
  | "chatgpt"
  | "user";

export type AgentSeatDef = {
  key: AgentSeatKey;
  slug: string | null;
  label: string;
  sprite: string;
  routeType?: BrainRoute["route_type"];
};

export const CARMEN_CHARACTER = carmenCharacterImage;

export const CARMEN_AVATAR_STYLE = {
  backgroundImage: `url(${CARMEN_CHARACTER})`,
  backgroundSize: "230% auto",
  backgroundPosition: "52% top",
  backgroundRepeat: "no-repeat",
};

export const AGENT_SPRITES: Record<AgentSeatKey, string> = {
  shared: "/command-center/ghost-carmen.png",
  carmen: CARMEN_CHARACTER,
  cursor: "/command-center/ghost-cursor.png",
  grok: "/command-center/ghost-grok.png",
  codex: "/command-center/ghost-codex.png",
  claude: "/command-center/ghost-carmen.png",
  chatgpt: "/command-center/ghost-codex.png",
  user: "/command-center/ghost-carmen.png",
};

export function seatKeyFromRoute(
  route: BrainRoute | null | undefined,
): AgentSeatKey {
  if (!route) {
    return "carmen";
  }
  if (route.route_type === "parliament" || route.slug === "parliament") {
    return "shared";
  }
  if (route.slug === "internal") {
    return "carmen";
  }
  const slug = route.slug as AgentSeatKey;
  if (slug in AGENT_SPRITES) {
    return slug;
  }
  return "carmen";
}

export function routeForSeatKey(
  routes: Array<BrainRoute>,
  key: AgentSeatKey,
): BrainRoute | undefined {
  if (key === "shared") {
    return routes.find(
      (r) => r.slug === "parliament" || r.route_type === "parliament",
    );
  }
  if (key === "carmen") {
    return routes.find(
      (r) => r.slug === "internal" || r.route_type === "internal",
    );
  }
  return routes.find((r) => r.slug === key);
}

export function messageSpeakerKey(msg: {
  role: string;
  speaker?: string | null;
  channel?: string | null;
}): AgentSeatKey {
  if (msg.role === "user") {
    return "user";
  }
  const raw = (msg.speaker || msg.channel || "carmen").toLowerCase();
  if (raw === "internal" || raw === "carmen" || raw === "parliament") {
    return "carmen";
  }
  if (raw in AGENT_SPRITES) {
    return raw as AgentSeatKey;
  }
  return "carmen";
}

export function spriteForMessage(msg: {
  role: string;
  speaker?: string | null;
  channel?: string | null;
}): string {
  return AGENT_SPRITES[messageSpeakerKey(msg)];
}

type ChatLike = {
  role: string;
  speaker?: string | null;
  channel?: string | null;
};

/** Ghost sprite for the agent that opened a Command Center chat topic. */
export function topicAgentSprite(
  conv: Pick<TopicChat, "brain_route_id" | "routing_mode">,
  routes: Array<BrainRoute>,
): string {
  const route = routeForRestoredChat(routes, conv);
  const key = seatKeyFromRoute(route);
  return AGENT_SPRITES[key === "user" ? "carmen" : key];
}

export function topicAgentLabel(
  conv: Pick<TopicChat, "brain_route_id" | "routing_mode">,
  routes: Array<BrainRoute>,
): string {
  return routeForRestoredChat(routes, conv).label;
}

/** Normalize channel/speaker tags to a seat slug family. */
export function messageChannelKey(msg: ChatLike): string {
  const raw = String(msg.channel || msg.speaker || "")
    .toLowerCase()
    .trim();
  if (!raw || raw === "user") {
    return "";
  }
  if (raw === "internal" || raw === "carmen") {
    return "internal";
  }
  if (raw === "parliament" || raw === "shared") {
    return "parliament";
  }
  return raw;
}

function messageBelongsToRoute(msg: ChatLike, route: BrainRoute): boolean {
  const channel = messageChannelKey(msg);
  if (route.route_type === "parliament" || route.slug === "parliament") {
    return true;
  }

  if (route.slug === "internal" || route.route_type === "internal") {
    // Legacy untagged lines lived on Carmen; hide other direct seats.
    // A Claude project's reply answers in Carmen's thread (aios#1624).
    if (!channel || (msg as { project?: unknown }).project) {
      return true;
    }
    return channel === "internal" || channel === "carmen";
  }

  // Direct seat: only that seat's traffic (including the user's lines to it).
  if (!channel) {
    return false;
  }
  // Model brains all have provider "model"; only the slug identifies one.
  if (route.route_type === "model") {
    return channel === route.slug;
  }
  return channel === route.slug || channel === route.provider;
}

/**
 * Shared/parliament shows all agent traffic.
 * Direct seats (and Carmen) show only that seat's thread — including user lines.
 * With the main agent alone ([routes]) there are no seats to tell apart: a chat
 * kept from an earlier brain shows whole.
 */
export function filterMessagesForRoute<T extends ChatLike>(
  messages: Array<T>,
  route: BrainRoute | null,
  routes: Array<BrainRoute> = [],
): Array<T> {
  if (
    !route ||
    isMainAgentChat(routes) ||
    route.route_type === "parliament" ||
    route.slug === "parliament"
  ) {
    return messages;
  }
  return messages.filter((m) => messageBelongsToRoute(m, route));
}

/** Last open chat per seat so switching Cursor ↔ Carmen does not reuse the same thread. */
export function lastConversationStorageKeyForSeat(
  tenantId: string,
  seatSlug: string,
): string {
  return `aios:cc-conversation:${tenantId}:${seatSlug || DEFAULT_BRAIN_SLUG}`;
}

/** The messages of the chat's selected seat. */
export function seatMessages<T extends ChatLike>(
  messages: Array<T>,
  seat: { selected: BrainRoute; routes: Array<BrainRoute> },
): Array<T> {
  return filterMessagesForRoute(messages, seat.selected, seat.routes);
}
