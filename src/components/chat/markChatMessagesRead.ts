import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  chatThreadPhoneVariants,
  normalizeChatThreadPhone,
} from "@/lib/chatThreadIdentity.mjs";

/** The conversation whose messages are marked. */
export interface ChatThread {
  tenantId: string;
  contactId: string;
  contactType: "client" | "lead" | "group" | "unknown" | "telegram";
  phone: string | null | undefined;
  /** `sender_phone` of the messages on screen, in the format each was stored. */
  shownPhones: Array<string | null>;
}

const ENTITY_COLUMN = {
  client: "client_id",
  lead: "lead_id",
  group: "group_id",
} as const;

/**
 * Marks the thread's unread inbound messages as read. One update goes by the
 * linked contact and one by phone, each on its own index: joined by OR with a
 * suffix match, Postgres ran the RLS checks on every message of the tenant and
 * the update timed out (aios#2509). Returns false when nothing identifies the
 * thread; throws when an update fails.
 */
export async function markChatMessagesRead(
  db: Pick<SupabaseClient<Database>, "from">,
  thread: ChatThread,
): Promise<boolean> {
  const entityColumn = entityColumnOf(thread.contactType);
  const phones = threadPhones(thread);
  if (!entityColumn && !phones.length) {
    return false;
  }

  if (entityColumn) {
    const { error } = await markUnread(db, thread.tenantId).eq(
      entityColumn,
      thread.contactId,
    );
    if (error) {
      throw error;
    }
  }
  if (phones.length) {
    const { error } = await markUnread(db, thread.tenantId).in(
      "sender_phone",
      phones,
    );
    if (error) {
      throw error;
    }
  }
  return true;
}

/** An update marking the tenant's unread inbound messages, for the caller to narrow. */
function markUnread(
  db: Pick<SupabaseClient<Database>, "from">,
  tenantId: string,
) {
  return db
    .from("chat_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .eq("direction", "inbound")
    .is("read_at", null);
}

/** The column linking a message to this kind of contact; none for a bare phone. */
function entityColumnOf(contactType: ChatThread["contactType"]) {
  return contactType === "unknown" || contactType === "telegram"
    ? null
    : ENTITY_COLUMN[contactType];
}

/** Every stored form of the thread's phone; a group is identified by its id alone. */
function threadPhones({ contactType, phone, shownPhones }: ChatThread) {
  const identity = normalizeChatThreadPhone(phone);
  if (!identity || contactType === "group" || contactType === "telegram") {
    return [];
  }
  // A linked contact's thread can also show another number; that one is not its phone.
  const shown = shownPhones.filter(
    (shownPhone): shownPhone is string =>
      normalizeChatThreadPhone(shownPhone) === identity,
  );
  return [...new Set([...chatThreadPhoneVariants(phone), ...shown])];
}
