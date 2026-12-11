/**
 * The group echo guard's body check: Manus mirrors our own sends to a group back as
 * inbound, so a group message whose text matches an outbound we sent to that same group
 * in the last two minutes is our echo (aios#1695), unless `keepMirroredMessage` keeps it.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { keepMirroredMessage } from "./echo-keep.ts";

/** How far back an outbound to the group still explains a matching inbound. */
export const GROUP_ECHO_WINDOW_MS = 2 * 60 * 1000;

/** The providers whose sends Manus mirrors back into the group. */
const ECHO_PROVIDERS = ["manus_wa", "green_api"];

/** The message to check: the group, the tenants that may own it (each read is scoped to one), and its text. */
export type GroupEchoCheck = {
  tenantIds: Array<string>;
  groupChatId: string;
  messageText: string;
  now: Date;
};

/**
 * Whether an outbound with this text went to this group within the window. A failed read
 * is logged and answers false, so the message is kept rather than dropped.
 */
export async function isOwnGroupEcho(
  db: Pick<DbClient, "from">,
  check: GroupEchoCheck,
): Promise<boolean> {
  for (const tenantId of new Set(check.tenantIds)) {
    if (await echoUnderTenant(db, tenantId, check)) {
      return true;
    }
  }
  return false;
}

/** Whether this tenant's rows hold a matching outbound to the group. */
async function echoUnderTenant(
  db: Pick<DbClient, "from">,
  tenantId: string,
  check: GroupEchoCheck,
): Promise<boolean> {
  const groupIds = await groupRowIds(db, tenantId, check.groupChatId);
  if (groupIds.length === 0) {
    return false;
  }

  const since = new Date(check.now.getTime() - GROUP_ECHO_WINDOW_MS);
  const { data, error } = await db
    .from("chat_messages")
    .select("provider, typed:raw_provider_data->>typeWebhook")
    .eq("tenant_id", tenantId)
    .in("group_id", groupIds)
    .eq("direction", "outbound")
    .in("provider", ECHO_PROVIDERS)
    .eq("message_text", check.messageText)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error("[manus-wa group] echo lookup failed:", error.message);
    return false;
  }
  // As in the private guard: a message a person typed on a Green API phone is kept.
  const latest = data?.[0];
  return !!latest && !keepMirroredMessage(latest, check.messageText);
}

/** The whatsapp_groups ids of this group chat under one tenant. */
async function groupRowIds(
  db: Pick<DbClient, "from">,
  tenantId: string,
  groupChatId: string,
): Promise<Array<string>> {
  const { data, error } = await db
    .from("whatsapp_groups")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("group_chat_id", groupChatId);
  if (error) {
    console.error("[manus-wa group] echo group lookup failed:", error.message);
    return [];
  }
  return (data ?? []).map((row) => row.id);
}
