/**
 * What the weekly drafts read: the clients that opted in, each one's group
 * and its latest pulse snapshot.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { WeeklyFacts } from "./compose.ts";

type Db = Pick<DbClient, "from">;

/** A client that gets a weekly update. */
export type OptedInClient = {
  id: string;
  tenant_id: string;
  name: string;
  whatsapp_group_id: string | null;
};

/** A snapshot older than this does not describe the past week. */
const SNAPSHOT_MAX_AGE_MS = 36 * 60 * 60 * 1000;

/** Active clients with weekly_update_enabled, optionally of one tenant or client. */
export async function loadOptedInClients(
  db: Db,
  scope: { tenantId: string | null; clientId: string | null },
): Promise<Array<OptedInClient>> {
  // tenant-scope: a service-role cron over every tenant's opted-in clients; each row keeps its tenant_id.
  let query = db
    .from("clients")
    .select("id, tenant_id, name, whatsapp_group_id")
    .eq("weekly_update_enabled", true)
    .eq("status", "active")
    .order("tenant_id")
    .limit(1000);
  if (scope.tenantId) {
    query = query.eq("tenant_id", scope.tenantId);
  }
  if (scope.clientId) {
    query = query.eq("id", scope.clientId);
  }
  const { data, error } = await query;
  if (error) {
    throw new Error(`opted-in clients read failed: ${error.message}`);
  }
  // A client with no tenant cannot be drafted for: its group and data live in a tenant.
  return (data ?? []).flatMap((row) =>
    row.tenant_id ? [{ ...row, tenant_id: row.tenant_id }] : [],
  );
}

/** The client's group when it exists in the tenant and is not blocked. */
export async function loadClientGroup(
  db: Db,
  client: OptedInClient,
): Promise<{ id: string; name: string } | null> {
  if (!client.whatsapp_group_id) {
    return null;
  }
  const { data, error } = await db
    .from("whatsapp_groups")
    .select("id, group_name")
    .eq("id", client.whatsapp_group_id)
    .eq("tenant_id", client.tenant_id)
    .eq("is_blocked", false)
    .maybeSingle();
  if (error) {
    throw new Error(`client group read failed: ${error.message}`);
  }
  return data ? { id: data.id, name: data.group_name } : null;
}

/** The client's newest snapshot of the last 36 hours as weekly facts. */
export async function loadWeeklyFacts(
  db: Db,
  client: OptedInClient,
  now: Date,
): Promise<WeeklyFacts | null> {
  const { data, error } = await db
    .from("campaign_pulse_snapshots")
    .select(
      "spend_7d, leads_7d, cpl_7d, cpl_change_pct, is_ecommerce, purchases_7d, revenue_7d, roas_7d, data_fresh_through",
    )
    .eq("tenant_id", client.tenant_id)
    .eq("client_id", client.id)
    .gte(
      "calculated_at",
      new Date(now.getTime() - SNAPSHOT_MAX_AGE_MS).toISOString(),
    )
    .order("calculated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new Error(`pulse snapshot read failed: ${error.message}`);
  }
  if (!data) {
    return null;
  }
  return {
    clientName: client.name,
    freshThrough: data.data_fresh_through,
    spend: Number(data.spend_7d) || 0,
    leads: Number(data.leads_7d) || 0,
    cpl: data.cpl_7d,
    cplChangePct: data.cpl_change_pct,
    isEcommerce: data.is_ecommerce,
    purchases: Number(data.purchases_7d) || 0,
    revenue: Number(data.revenue_7d) || 0,
    roas: data.roas_7d,
  };
}
