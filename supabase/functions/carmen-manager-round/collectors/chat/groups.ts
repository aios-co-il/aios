/**
 * The tenant's WhatsApp groups an alert names: their names and saved invite
 * links, read by group_chat_id for the group threads the run reviewed.
 */
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { throwIf } from "../../../_shared/manager-round/db-error.ts";
import type { GroupDirectory, GroupInfo } from "./wa-link.ts";

/** Ids per request, to keep the URL short. */
const CHUNK = 100;

/** The tenant's groups with these chat ids. */
export async function loadGroupDirectory(
  db: DbClient,
  tenantId: string,
  chatIds: Array<string>,
): Promise<GroupDirectory> {
  const groups = new Map<string, GroupInfo>();
  const ids = [...new Set(chatIds)];
  for (let start = 0; start < ids.length; start += CHUNK) {
    const { data, error } = await db
      .from("whatsapp_groups")
      .select("group_chat_id, group_name, invite_link")
      .eq("tenant_id", tenantId)
      .in("group_chat_id", ids.slice(start, start + CHUNK));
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
