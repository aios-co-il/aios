// Reads and bookkeeping shared by the campaign actions.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Tables } from "../../_shared/database.types.ts";

export type Campaign = Tables<"wa_warm_campaigns">;

/** The org's campaign, or null. */
export async function findCampaign(
  admin: DbClient,
  campaignId: string,
  tenantId: string,
): Promise<Campaign | null> {
  const { data } = await admin
    .from("wa_warm_campaigns")
    .select("*")
    .eq("id", campaignId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return data;
}

/** Recounts the campaign's recipients by status and saves the counts. */
export async function refreshCampaignStats(
  admin: DbClient,
  campaignId: string,
): Promise<Record<string, number>> {
  // tenant-scope: the campaign was read for this org by the caller.
  const { data: rows } = await admin
    .from("wa_warm_recipients")
    .select("status")
    .eq("campaign_id", campaignId);
  const stats: Record<string, number> = { total: 0 };
  for (const row of rows ?? []) {
    stats.total += 1;
    stats[row.status] = (stats[row.status] || 0) + 1;
  }
  await admin.from("wa_warm_campaigns").update({ stats }).eq("id", campaignId);
  return stats;
}

/** Marks the campaign completed now. */
export async function completeCampaign(admin: DbClient, campaignId: string) {
  await admin
    .from("wa_warm_campaigns")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", campaignId);
}

/** How many recipients still wait to be sent. */
export async function countPending(
  admin: DbClient,
  campaignId: string,
): Promise<number | null> {
  // tenant-scope: the campaign was read for this org by the caller.
  const { count } = await admin
    .from("wa_warm_recipients")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campaignId)
    .eq("status", "pending");
  return count;
}
