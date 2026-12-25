import { skipToken, useQuery } from "@tanstack/react-query";
import {
  type ChatConnection,
  useChatConnections,
} from "@/hooks/useChatConnections";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { ChatContact } from "./chatContact";
import type { ChatFilter } from "./ChatConnectionSelector";

/** Which part of the organization's chats the page shows. */
interface ActiveChatsScope {
  tenantId: string | null | undefined;
  chatFilter: ChatFilter;
  /** While searching, the list on screen comes from the search instead. */
  isSearching: boolean;
}

/** A row of the RPC version that takes connection owners; the older ones lack the sender. */
type ContactRow = Extract<
  Database["public"]["Functions"]["get_chat_contacts"],
  { Returns: Array<{ sender_phone: string }> }
>["Returns"][number];

/**
 * The contacts with messages, on the lines the user may read. The list waits
 * for the lines, and its key holds only what the RPC is asked: loading it before
 * them, and again for each unrelated value that arrived, sent the slow RPC
 * several times per page load (aios#2514).
 */
export function useActiveChats(scope: ActiveChatsScope) {
  const { tenantId, chatFilter, isSearching } = scope;
  const { data: connections = [], isLoading: areConnectionsLoading } =
    useChatConnections(tenantId);

  const connection =
    chatFilter.kind === "connection"
      ? connections.find(({ id }) => id === chatFilter.integrationId)
      : undefined;
  const ownerIds = ownerIdsOf(
    chatFilter.kind === "connection" ? [connection] : connections,
  );
  // One owner can hold several lines, so a chosen line also narrows by provider.
  const provider = connection?.active_chat_provider ?? null;

  const isReady = !areConnectionsLoading && !isSearching;
  const chats = useQuery({
    queryKey: [
      "active-chats",
      tenantId,
      ownerIds?.join(",") ?? "self",
      provider ?? "any",
    ],
    queryFn:
      tenantId && isReady
        ? () => fetchActiveChats(tenantId, ownerIds, provider)
        : skipToken,
    refetchInterval: 30000,
  });

  return {
    activeChats: chats.data,
    isLoading: areConnectionsLoading || chats.isLoading,
  };
}

/** The distinct owners of the lines; null, the caller alone, when none has one. */
function ownerIdsOf(connections: Array<ChatConnection | undefined>) {
  const ids = new Set(
    connections
      .map((connection) => connection?.user_id)
      .filter((id): id is string => !!id),
  );
  return ids.size > 0 ? Array.from(ids) : null;
}

/** Reads the contact list from the database. */
async function fetchActiveChats(
  tenantId: string,
  ownerIds: Array<string> | null,
  provider: ChatConnection["active_chat_provider"] | null,
) {
  const { data, error } = await supabase.rpc("get_chat_contacts", {
    p_tenant_id: tenantId,
    p_connection_user_ids: ownerIds,
    p_provider: provider,
  });
  if (error) {
    console.error("Error fetching active chats:", error);
    throw error;
  }

  return data.map(toChatContact);
}

/** The list row of an RPC row; Telegram chats come from their own table. */
function toChatContact(row: ContactRow) {
  return {
    id: row.contact_id,
    name: row.name,
    contact_name: row.contact_name,
    phone: row.phone,
    email: row.email,
    agency_id: row.agency_id,
    agency_name: row.agency_name,
    manychat_subscriber_id: row.manychat_subscriber_id,
    active_chat_provider: row.active_chat_provider,
    contact_type: row.contact_type as Exclude<
      ChatContact["contact_type"],
      "telegram"
    >,
    unread_count: row.unread_count || 0,
    last_message_at: row.last_message_at,
    sender_phone: row.sender_phone,
    is_blocked: row.is_blocked || false,
    has_messages: true,
    whatsapp_avatar_url: row.whatsapp_avatar_url,
  };
}
