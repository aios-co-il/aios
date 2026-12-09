/**
 * Who a chat is talking to (aios#1624): once a message reaches a Claude project ("לילו …"), the
 * chat's next messages go on to that project without its name, so Carmen does not answer them.
 * Naming Carmen ("כרמן …", "מיני מי …") or another project moves the chat, and 30 quiet minutes
 * end it. carmen_project_focus holds the project per chat (service role only); no row is Carmen.
 * A failed read or write is logged and the message is routed as if the chat had no project.
 */
import type { DbClient } from "../supabase-clients.ts";
import { normalizeNotifyPhone } from "../carmen-notify-target.ts";
import { addressesCarmen, parseProjectTrigger } from "./match.ts";
import { quotedRoute } from "./prefix.ts";
import type { ProjectRoute } from "./route.ts";

/** How long a chat stays with a project after its last message there. */
export const FOCUS_MINUTES = 30;

/** A chat's project, as carmen_project_focus holds it. */
export type ChatFocus = { route_id: string; updated_at: string };

/** Where a message goes: a project and what it gets, or null for Carmen. */
export type ChatTarget = { route: ProjectRoute; content: string } | null;

/** The key of a private WhatsApp chat on Carmen's line, or null without a phone. */
export function whatsAppChatKey(phone: string | null): string | null {
  const digits = normalizeNotifyPhone(phone);
  return digits ? `whatsapp:${digits}` : null;
}

/** The key of an app chat or app voice call, or null before it has a conversation. */
export function conversationChatKey(
  conversationId: string | null | undefined,
): string | null {
  return conversationId ? `conversation:${conversationId}` : null;
}

/**
 * The project a message without a project's name goes to: the chat's project, unless the
 * message names Carmen, the 30 minutes passed or the route is no longer the sender's. Pure.
 */
export function focusedRoute(
  message: string,
  routes: ReadonlyArray<ProjectRoute>,
  focus: ChatFocus | null,
  now: Date,
): ProjectRoute | null {
  if (!focus || addressesCarmen(message)) {
    return null;
  }
  const age = now.getTime() - new Date(focus.updated_at).getTime();
  if (!(age >= 0 && age <= FOCUS_MINUTES * 60_000)) {
    return null;
  }
  return routes.find((route) => route.id === focus.route_id) ?? null;
}

/**
 * Where the chat's message goes, and the chat's project after it: a project's name, or a reply
 * quoting its answer ([quotedBody]), moves the chat there; a message without one stays with the
 * chat's project; a message for Carmen ends it. [chatKey] null routes by name and quote only.
 * [allowEmpty] lets an empty message (a picture) follow a quote or the chat's project.
 */
export async function chatTarget(
  sb: DbClient,
  args: {
    tenantId: string;
    chatKey: string | null;
    message: string;
    routes: ReadonlyArray<ProjectRoute>;
    quotedBody?: string | null;
    allowEmpty?: boolean;
  },
): Promise<ChatTarget> {
  const content = args.message.trim();
  const sendable = content !== "" || Boolean(args.allowEmpty);
  const quoted = quotedRoute(args.quotedBody ?? null, args.routes);
  const named =
    parseProjectTrigger(args.message, args.routes) ??
    (quoted && sendable ? { route: quoted, content } : null);
  if (!args.chatKey) {
    return named;
  }
  if (named) {
    await focusOn(sb, args.tenantId, args.chatKey, named.route.id);
    return named;
  }
  const focus = await readFocus(sb, args.tenantId, args.chatKey);
  const route = focusedRoute(args.message, args.routes, focus, new Date());
  if (route && sendable) {
    await focusOn(sb, args.tenantId, args.chatKey, route.id);
    return { route, content };
  }
  if (focus) {
    await endFocus(sb, args.tenantId, args.chatKey);
  }
  return null;
}

/** Puts the chat with the project, from now. */
export async function focusOn(
  sb: DbClient,
  tenantId: string,
  chatKey: string,
  routeId: string,
): Promise<void> {
  const { error } = await sb.from("carmen_project_focus").upsert(
    {
      tenant_id: tenantId,
      chat_key: chatKey,
      route_id: routeId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,chat_key" },
  );
  if (error) {
    console.error(`[project-routes] focus not saved: ${error.message}`);
  }
}

/**
 * Restarts the 30 minutes of the chats still with the project when its answer arrives, so a
 * reply to a slow answer reaches the project too.
 */
export async function touchFocus(
  sb: DbClient,
  tenantId: string,
  chatKeys: ReadonlyArray<string | null>,
  routeId: string,
): Promise<void> {
  const keys = chatKeys.filter((key): key is string => key !== null);
  if (keys.length === 0) {
    return;
  }
  const { error } = await sb
    .from("carmen_project_focus")
    .update({ updated_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("route_id", routeId)
    .in("chat_key", keys);
  if (error) {
    console.error(`[project-routes] focus not renewed: ${error.message}`);
  }
}

/** The chat's project, or null when it has none or the read failed. */
async function readFocus(
  sb: DbClient,
  tenantId: string,
  chatKey: string,
): Promise<ChatFocus | null> {
  const { data, error } = await sb
    .from("carmen_project_focus")
    .select("route_id, updated_at")
    .eq("tenant_id", tenantId)
    .eq("chat_key", chatKey)
    .maybeSingle();
  if (error) {
    console.error(`[project-routes] focus not read: ${error.message}`);
    return null;
  }
  return data;
}

/** Returns the chat to Carmen. */
async function endFocus(
  sb: DbClient,
  tenantId: string,
  chatKey: string,
): Promise<void> {
  const { error } = await sb
    .from("carmen_project_focus")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("chat_key", chatKey);
  if (error) {
    console.error(`[project-routes] focus not ended: ${error.message}`);
  }
}
