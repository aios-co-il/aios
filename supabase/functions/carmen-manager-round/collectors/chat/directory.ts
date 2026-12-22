/**
 * What an alert needs to link a chat in WhatsApp: the tenant's groups (name,
 * saved invite link) by group_chat_id, and the phones on the clients' cards
 * and contacts, for the threads the run reviewed. Only a link depends on it,
 * so a failed read leaves the alerts without a WhatsApp link instead of
 * failing the run.
 */
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import type { ChatDirectory, GroupInfo } from "./wa-link.ts";

/** Ids per request, to keep the URL short. */
const CHUNK = 100;

/** What the directory is read for: group chat ids and clients, with their tenants. */
export type DirectoryQuery = {
  tenantId: string;
  groupChatIds: Array<string>;
  clientIds: Array<string>;
  /** The run's tenant and the tenants of the clients it read. */
  clientTenantIds: Array<string>;
};

/** The directory, or an empty one (and a log line) when a read fails. */
export async function loadChatDirectory(
  db: DbClient,
  query: DirectoryQuery,
): Promise<ChatDirectory> {
  try {
    const [groups, phones] = await Promise.all([
      loadGroups(db, query.tenantId, query.groupChatIds),
      loadPhones(db, query.clientTenantIds, query.clientIds),
    ]);
    return { groups, phones };
  } catch (error) {
    console.error(
      `[carmen-manager-round] chat links for ${query.tenantId} unavailable`,
      error,
    );
    return { groups: new Map(), phones: new Map() };
  }
}

/** The tenant's groups with these chat ids. */
async function loadGroups(
  db: DbClient,
  tenantId: string,
  chatIds: Array<string>,
): Promise<Map<string, GroupInfo>> {
  const groups = new Map<string, GroupInfo>();
  for (const ids of chunks(chatIds)) {
    const { data, error } = await db
      .from("whatsapp_groups")
      .select("group_chat_id, group_name, invite_link")
      .eq("tenant_id", tenantId)
      .in("group_chat_id", ids);
    throwIf(error, "whatsapp_groups");
    for (const row of data ?? []) {
      groups.set(row.group_chat_id, {
        name: row.group_name,
        invite: row.invite_link,
      });
    }
  }
  return groups;
}

/** The phones of these clients (card and contacts), read tenant by tenant. */
async function loadPhones(
  db: DbClient,
  tenantIds: Array<string>,
  clientIds: Array<string>,
): Promise<Map<string, Array<string>>> {
  const phones = new Map<string, Array<string>>();
  function add(clientId: string, phone: string | null) {
    if (phone) {
      phones.set(clientId, [...(phones.get(clientId) ?? []), phone]);
    }
  }
  for (const tenantId of new Set(tenantIds)) {
    for (const ids of chunks(clientIds)) {
      const clients = await db
        .from("clients")
        .select("id, phone")
        .eq("tenant_id", tenantId)
        .in("id", ids);
      throwIf(clients.error, "clients");
      const contacts = await db
        .from("client_contacts")
        .select("client_id, phone")
        .eq("tenant_id", tenantId)
        .in("client_id", ids);
      throwIf(contacts.error, "client_contacts");
      for (const row of clients.data ?? []) {
        add(row.id, row.phone);
      }
      for (const row of contacts.data ?? []) {
        add(row.client_id, row.phone);
      }
    }
  }
  return phones;
}

/** The distinct ids in chunks of CHUNK. */
function chunks(ids: Array<string>): Array<Array<string>> {
  const unique = [...new Set(ids)];
  const out: Array<Array<string>> = [];
  for (let start = 0; start < unique.length; start += CHUNK) {
    out.push(unique.slice(start, start + CHUNK));
  }
  return out;
}
