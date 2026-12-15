/**
 * carmen_project_focus, the chat keys and its reads and writes for focus.ts (aios#1624). Each failure is logged and
 * leaves the chat as if it had no project.
 */
import type { DbClient } from "../supabase-clients.ts";
import { normalizeNotifyPhone } from "../carmen-notify-target.ts";

/** A chat's project, as carmen_project_focus holds it. */
export type ChatFocus = { route_id: string; updated_at: string };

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

/** Restarts the 30 minutes of the chats a project's answer goes back to (touchFocus). */
export async function renewRequestFocus(
  sb: DbClient,
  request: {
    tenant_id: string;
    conversation_id: string;
    route_id: string;
    reply_whatsapp: { phone_number: string | null; is_group: boolean } | null;
  },
): Promise<void> {
  const chat = request.reply_whatsapp;
  await touchFocus(
    sb,
    request.tenant_id,
    [
      conversationChatKey(request.conversation_id),
      chat && !chat.is_group ? whatsAppChatKey(chat.phone_number) : null,
    ],
    request.route_id,
  );
}

/** The chat's project, or null when it has none or the read failed. */
export async function readFocus(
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
export async function endFocus(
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
