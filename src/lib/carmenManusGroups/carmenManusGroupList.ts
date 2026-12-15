import { supabase } from "@/integrations/supabase/client";
import {
  collectSyncedCatalog,
  mergeSyncCatalogWithDb,
} from "../carmenManusGroupsSync.mjs";
import {
  fetchGroupsByChatIds,
  fetchManusTrafficGroupIds,
  fetchWhatsappGroupPages,
} from "./whatsappGroupRows";

/**
 * Groups Carmen can see in conversation-access UI.
 * Source of truth: Manus Gateway list-groups sync (actual bot membership).
 * Legacy fallback (pre-sync only): manus_wa message traffic — never Green API.
 */
export async function fetchCarmenManusGroups(tenantId: string) {
  const { data: manusIntegrations, error: manusIntErr } = await supabase
    .from("tenant_integrations")
    .select("id, user_id, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true);

  if (manusIntErr) {
    throw manusIntErr;
  }
  if (!manusIntegrations?.length) {
    return [];
  }

  const { entries, chatIds, hasSync } = collectSyncedCatalog(manusIntegrations);
  const notBlocked = "is_blocked.is.null,is_blocked.eq.false";

  if (hasSync && (entries.length > 0 || chatIds.length > 0)) {
    const dbByChatId = await fetchGroupsByChatIds(tenantId, chatIds);

    // Also include any rows already tagged from prior syncs (names may be fresher in DB).
    const taggedRows = await fetchWhatsappGroupPages((from, to) =>
      supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id, is_blocked")
        .eq("tenant_id", tenantId)
        .eq("description", "manus_wa_sync")
        .or(notBlocked)
        .order("group_name")
        .range(from, to),
    );
    for (const row of taggedRows) {
      dbByChatId.set(row.group_chat_id, row);
    }

    return mergeSyncCatalogWithDb(entries, dbByChatId);
  }

  const ids = new Set<string>();
  await fetchManusTrafficGroupIds(tenantId, ids);
  if (ids.size === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from("whatsapp_groups")
    .select("id, group_name, group_chat_id, is_blocked")
    .eq("tenant_id", tenantId)
    .in("id", [...ids])
    .or(notBlocked)
    .order("group_name");
  if (error) {
    throw error;
  }
  return data || [];
}

/** Ids of the groups fetchCarmenManusGroups lists. */
export async function fetchCarmenManusGroupIds(
  tenantId: string,
): Promise<Set<string>> {
  const groups = await fetchCarmenManusGroups(tenantId);
  return new Set(groups.map((g) => String(g.id)));
}
