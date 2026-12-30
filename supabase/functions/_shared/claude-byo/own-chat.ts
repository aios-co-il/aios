/**
 * The private WhatsApp chat a person keeps with their own Claude (AIOS × Claude): where a reminder
 * they asked that Claude for arrives. It is read from their own active connection only, so nothing
 * a caller sends can name another line, phone or org.
 */
import type { DbClient } from "../supabase-clients.ts";
import { mayUseOwnClaude, type OwnRoute, ownRoutes } from "./own-routes.ts";
import { phoneListed } from "../project-routes/phones.ts";
import { normalizeNotifyPhone } from "../carmen-notify-target.ts";

export type OwnChat = {
  integrationId: string;
  phone: string;
  /** The person last wrote there in a voice note, so what they get is also spoken. */
  spoken: boolean;
};

/**
 * The person's chat with their own Claude in this org, or null when none is connected. `phone` keeps
 * to the chat a reminder was asked from, since one connection may allow several phones; without it,
 * a person writing from two chats at once gets null, because the call can't tell which one asked.
 */
export async function ownClaudeChat(
  sb: DbClient,
  tenantId: string,
  userId: string,
  phone?: string,
): Promise<OwnChat | null> {
  if (!(await mayUseOwnClaude(sb, tenantId, userId))) {
    return null;
  }
  const routes = await ownRoutes(sb, tenantId, userId);
  if (routes.length === 0) {
    return null;
  }
  const chat =
    (await lastChat(sb, tenantId, routes, phone)) ??
    (await onlyChat(sb, tenantId, userId, routes, phone));
  // Checked after the chat is read, so a message that lands in between is seen here.
  if (!phone && (await writingFromTwoChats(sb, tenantId, routes))) {
    return null;
  }
  return chat;
}

/** Whether messages their Claude may still answer came from more than one chat. */
async function writingFromTwoChats(
  sb: DbClient,
  tenantId: string,
  routes: ReadonlyArray<OwnRoute>,
): Promise<boolean> {
  const { data, error } = await sb
    .from("tenant_claude_requests")
    .select("integration_id, chat_phone")
    .eq("tenant_id", tenantId)
    .in(
      "route_id",
      routes.map((route) => route.id),
    )
    .not("chat_phone", "is", null)
    .gt("expires_at", new Date().toISOString());
  if (error) {
    throw new Error(`own Claude open requests: ${error.message}`);
  }
  const chats = (data ?? []).map(
    (request) => `${request.integration_id}:${request.chat_phone}`,
  );
  return new Set(chats).size > 1;
}

/** The chat of the person's last WhatsApp message to their Claude, while the route still allows it. */
async function lastChat(
  sb: DbClient,
  tenantId: string,
  routes: ReadonlyArray<OwnRoute>,
  phone?: string,
): Promise<OwnChat | null> {
  const requests = sb
    .from("tenant_claude_requests")
    .select("route_id, integration_id, chat_phone, voice_note")
    .eq("tenant_id", tenantId)
    .in(
      "route_id",
      routes.map((route) => route.id),
    )
    .not("chat_phone", "is", null);
  const { data, error } = await (
    phone ? requests.eq("chat_phone", phone) : requests
  )
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`own Claude last request: ${error.message}`);
  }
  const route = routes.find((candidate) => candidate.id === data?.route_id);
  if (!route || !data?.integration_id || !data.chat_phone) {
    return null;
  }
  const line = route.link.integration_id;
  const stillTheirs =
    phoneListed(data.chat_phone, route.allowed_phones) &&
    (!line || line === data.integration_id);
  return stillTheirs
    ? {
        integrationId: data.integration_id,
        phone: data.chat_phone,
        spoken: data.voice_note,
      }
    : null;
}

/**
 * Before a first message: the one phone of a connection tied to a line, unless an admin set it for
 * someone else (the switches may leave only another member). Several phones are a guess.
 */
async function onlyChat(
  sb: DbClient,
  tenantId: string,
  userId: string,
  routes: ReadonlyArray<OwnRoute>,
  phone?: string,
): Promise<OwnChat | null> {
  const { data, error } = await sb
    .from("tenant_member_phones")
    .select("phone")
    .eq("tenant_id", tenantId)
    .neq("user_id", userId);
  if (error) {
    throw new Error(`own Claude member phones: ${error.message}`);
  }
  const others = new Set(data?.map((m) => normalizeNotifyPhone(m.phone)));
  for (const route of routes) {
    const line = route.link.integration_id;
    const only =
      route.allowed_phones.length === 1
        ? normalizeNotifyPhone(route.allowed_phones[0])
        : null;
    if (line && only && !others.has(only) && (!phone || only === phone)) {
      return { integrationId: line, phone: only, spoken: false };
    }
  }
  return null;
}
