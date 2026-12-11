import { supabase } from "@/integrations/supabase/client";

type ManusGroupsSyncMeta = {
  synced_at?: string;
  group_chat_ids?: Array<string>;
  groups?: Array<{ groupChatId: string; groupId: string; name: string }>;
  count?: number;
};

export type ManusGroupsSyncInfo = {
  syncedAt?: string;
  count?: number;
  hasSync: boolean;
  via?: string;
  warning?: string;
};

/** Latest Manus groups sync of the tenant's active Manus lines. */
export async function fetchManusGroupsSyncInfo(
  tenantId: string,
): Promise<ManusGroupsSyncInfo> {
  const { data } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true);
  let syncedAt: string | undefined;
  let count = 0;
  let hasSync = false;
  let via: string | undefined;
  let warning: string | undefined;
  for (const row of data || []) {
    const sync = ((row as { settings?: Record<string, unknown> }).settings
      ?.manus_groups_sync || {}) as ManusGroupsSyncMeta & {
      via?: string;
      warning?: string;
    };
    if (sync.synced_at) {
      hasSync = true;
      if (!syncedAt || sync.synced_at > syncedAt) {
        syncedAt = sync.synced_at;
        via = sync.via;
        warning = sync.warning;
      }
      const catalogCount = Array.isArray(sync.groups) ? sync.groups.length : 0;
      const chatCount = sync.group_chat_ids?.length || 0;
      count = Math.max(count, catalogCount, chatCount, sync.count || 0);
    }
  }
  return { syncedAt, count, hasSync, via, warning };
}

/** Whether the tenant has an active Manus WhatsApp line. */
export async function tenantHasManusWa(tenantId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .limit(1);
  if (error) {
    throw error;
  }
  return (data || []).length > 0;
}
