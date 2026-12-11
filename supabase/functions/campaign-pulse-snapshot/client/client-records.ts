/* eslint-disable @typescript-eslint/no-explicit-any */
import { fetchCampaignLevelRecords } from "../../_shared/ads-sync/campaign-records.ts";
import { clientGoalModeOf } from "../../_shared/campaign-goal/client-goal-mode.ts";
import { reportCampaignGoalOf } from "../../_shared/campaign-goal/campaign-goals.ts";
import { computeGoalMetricsFromRecords } from "../../_shared/campaign-pulse.ts";
import { buildPulseCampaignRows } from "../../_shared/pulse-campaign-goals.mjs";
import { noResultsDaysByClientOf } from "../client-no-results.ts";
import { recordsThrough } from "../client-windows.ts";
import { jerusalemYmd } from "../context.ts";
import type { ClientPulseContext } from "./client-context.ts";

/**
 * Reads the client's campaign records and scores them per goal: the campaign
 * breakdown, the goal mode and the 7-day metrics of each goal.
 */
export async function scoreClientRecords(
  ctx: ClientPulseContext,
  client: any,
  activeTables: Array<any>,
) {
  const { windows } = ctx;
  // Every campaign-level row (no entity_level = campaign) since the oldest
  // window day, paged past PostgREST's 1000-row cap. A read error throws into
  // the no_data row instead of scoring a truncated set. Scoped by table_id
  // like the sync that writes these rows (it sweeps other tenant_ids).
  const records = await fetchCampaignLevelRecords(ctx.supabase, {
    tableIds: activeTables.map((table: any) => table.id),
    sinceYmd: windows.queryStart,
  });
  // Each record counts toward its campaign's goal, as the reports show it.
  const verdictOf = reportCampaignGoalOf(records, activeTables);
  const goalOf = (row: any) => verdictOf(row)?.goal;
  const recordsForGoal = (goal: "leads" | "ecommerce") =>
    records.filter((row: any) => verdictOf(row)?.goal === goal);
  const leadRecords = recordsForGoal("leads");
  const ecommerceRecords = recordsForGoal("ecommerce");
  const campaignBreakdown = buildPulseCampaignRows({
    records,
    tables: activeTables,
    nowYmd: jerusalemYmd(ctx.now),
    // Same cost thresholds the dashboard reads (pulse_alert_rules.manager.cost).
    alertRules: ctx.setting.pulse_alert_rules,
    // The client's full days without results before an alert (AIO-502).
    noResultsDaysByClient: noResultsDaysByClientOf(client),
  });
  const recent = records.filter(
    (row: any) => row.data?.date && row.data.date >= windows.recent30Start,
  );
  // Which goals the client's running campaigns have in their reports
  // (David, AIO-494): one sales campaign makes its ROAS count.
  const goalMode = clientGoalModeOf({
    records,
    goalOf,
    tables: activeTables,
    sinceYmd: windows.recent30Start,
  });
  const metricsOf = (goalRecords: Array<any>, goal: "leads" | "ecommerce") =>
    computeGoalMetricsFromRecords(
      recordsThrough(goalRecords, windows.end),
      goal,
      windows.current7Start,
      windows.previous7Start,
    );
  const freshest =
    recent
      .map((row: any) => row.data?.date)
      .filter(Boolean)
      .sort()
      .reverse()[0] || null;
  return {
    records,
    goalOf,
    leadRecords,
    ecommerceRecords,
    campaignBreakdown,
    recent,
    goalMode,
    leadMetrics: metricsOf(leadRecords, "leads"),
    ecommerceMetrics: metricsOf(ecommerceRecords, "ecommerce"),
    freshest,
  };
}
