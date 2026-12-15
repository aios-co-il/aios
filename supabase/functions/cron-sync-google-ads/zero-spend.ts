import type { AdsTable, CronContext } from "./context.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

type CampaignSpend = { name: string; recent: number; prior: number };

/**
 * From the stored rows of the last 14 days: a campaign that spent nothing
 * in the last 2 days after more than 5 in the 7 before gets an agent task
 * and an account_stopped_spending automation, once a day per campaign.
 */
export async function alertStoppedCampaigns(
  ctx: CronContext,
  tenantId: string,
  tenantTables: Array<AdsTable>,
): Promise<void> {
  try {
    const todayMs = Date.now();
    for (const table of tenantTables) {
      const { data: records } = await ctx.supabase
        .from("crm_records")
        .select("data")
        .eq("table_id", table.id)
        .eq("tenant_id", tenantId)
        .gte("created_at", new Date(todayMs - 14 * DAY_MS).toISOString())
        .limit(1000);
      if (!records || records.length === 0) {
        continue;
      }
      const perCampaign = spendByCampaign(records, todayMs);
      for (const [cid, agg] of Object.entries(perCampaign)) {
        if (agg.recent === 0 && agg.prior > 5) {
          await alertCampaign(ctx, tenantId, table, cid, agg, todayMs);
        }
      }
    }
  } catch (zeroErr: unknown) {
    console.error(
      `[google-ads zero-spend] tenant ${tenantId}:`,
      (zeroErr as { message?: string })?.message,
    );
  }
}

/** Spend per campaign in the last 2 days and in the 7 before. */
function spendByCampaign(
  records: Array<{ data: unknown }>,
  todayMs: number,
): Record<string, CampaignSpend> {
  const last2Cutoff = new Date(todayMs - 2 * DAY_MS)
    .toISOString()
    .split("T")[0];
  const prior7Cutoff = new Date(todayMs - 9 * DAY_MS)
    .toISOString()
    .split("T")[0];
  const perCampaign: Record<string, CampaignSpend> = {};
  for (const rec of records) {
    const d = (rec.data ?? {}) as Record<string, unknown>;
    const date = String(d.date || "");
    const cid = String(d.campaign_id || "");
    const name = String(d.campaign_name || cid);
    const cost = parseFloat(String(d.cost || d.spend || 0)) || 0;
    if (!cid || !date) {
      continue;
    }
    const c = (perCampaign[cid] ||= { name, recent: 0, prior: 0 });
    if (date >= last2Cutoff) {
      c.recent += cost;
    } else if (date >= prior7Cutoff) {
      c.prior += cost;
    }
  }
  return perCampaign;
}

/** The task and automation for one stopped campaign, unless sent today. */
async function alertCampaign(
  ctx: CronContext,
  tenantId: string,
  table: AdsTable,
  cid: string,
  agg: CampaignSpend,
  todayMs: number,
): Promise<void> {
  const taskTitle = `🚨 חשבון Google Ads עצר: ${agg.name}`;
  const { data: existing } = await ctx.supabase
    .from("agent_tasks")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("title", taskTitle)
    .gte("created_at", new Date(todayMs - DAY_MS).toISOString())
    .limit(1);
  if (existing && existing.length > 0) {
    return;
  }
  const { data: agent } = await ctx.supabase
    .from("ai_agents")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("active", true)
    .limit(1)
    .maybeSingle();
  if (agent) {
    await ctx.supabase.from("agent_tasks").insert({
      tenant_id: tenantId,
      agent_id: agent.id,
      title: taskTitle,
      description: `הקמפיין "${agg.name}" (${cid}) לא הוציא כסף ב-2 הימים האחרונים, למרות שהוציא ${agg.prior.toFixed(2)} ב-7 הימים הקודמים. ייתכן שהחשבון עצר.`,
      status: "open",
      priority: 1,
      task_mode: "anomaly_alert",
    });
  }
  await fetch(`${ctx.supabaseUrl}/functions/v1/trigger-automation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ctx.serviceKey}`,
    },
    body: JSON.stringify({
      trigger_type: "account_stopped_spending",
      tenant_id: tenantId,
      data: {
        provider: "google_ads",
        campaign_name: agg.name,
        campaign_id: cid,
        table_name: table.name,
        recent_spend: agg.recent,
        prior_spend: agg.prior,
      },
    }),
  }).catch(() => {});
}
