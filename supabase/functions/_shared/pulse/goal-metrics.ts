import { getSpendFromData, roasOf } from "../campaign-goal/ads-metrics.ts";
import { clientGoalModeOf } from "../campaign-goal/client-goal-mode.ts";
import { adsRowOutcomes, goalResultCount } from "../campaign-goal/outcomes.ts";
import { reportTableGoal } from "../campaign-goal/table-goal.ts";
import type { CampaignTableLike } from "./sync-tables.ts";

/** Keep only pulse rows for clients assigned to the given campaigner (client_team). */
export type CampaignGoal = "leads" | "ecommerce";
export type CampaignGoalMode = CampaignGoal | "hybrid";

/**
 * The active tables a goal's status reads: those whose report is set to the
 * goal, and those that hold its campaigns (a plain Meta table can run sales
 * campaigns, AIO-494).
 */
export function goalTables<T extends CampaignTableLike>(
  tables: Array<T>,
  goal: CampaignGoal,
  goalRecords: Array<{ table_id: string }>,
): Array<T> {
  const holding = new Set(goalRecords.map((row) => row.table_id));
  return tables.filter(
    (table) =>
      reportTableGoal(table) === goal ||
      (table.id !== undefined && holding.has(table.id)),
  );
}

/**
 * How many recent rows a goal's status counts as data: its own campaigns'
 * rows, plus the traffic (exposure) rows of the tables it reads. A table that
 * spends only on exposure campaigns is synced, so it must not read as stale or
 * missing (AIO-496); rows of the other goal still do not count.
 */
export function goalRecentRecordCount<
  T extends { table_id: string; data?: Record<string, unknown> | null },
>(input: {
  records: Array<T>;
  goal: CampaignGoal;
  tables: Array<CampaignTableLike>;
  goalOf: (record: T) => string | undefined;
  sinceYmd: string;
}): number {
  const tableIds = new Set(input.tables.map((table) => table.id));
  return input.records.filter((record) => {
    const goal = input.goalOf(record);
    return (
      String(record.data?.date ?? "") >= input.sinceYmd &&
      tableIds.has(record.table_id) &&
      (goal === input.goal || goal === "traffic")
    );
  }).length;
}

/**
 * A client's goal mode when no campaign rows were read: its active report
 * tables' own goals (clientGoalModeOf's fallback).
 */
export function detectCampaignGoalMode(
  tables: Array<CampaignTableLike>,
): CampaignGoalMode {
  return clientGoalModeOf({
    records: [],
    goalOf: () => undefined,
    tables,
    sinceYmd: "",
  });
}

export type GoalMetricBundle = {
  spend: number;
  outcomes: number;
  revenue: number;
  efficiency: number | null;
  changePct: number | null;
};

type RecordLike = { data?: Record<string, unknown> | null };

/** A window's spend, results and revenue as the report counts them for `goal`. */
type GoalWindowTotals = { spend: number; outcomes: number; revenue: number };

/** Spend, goal results and revenue summed over the rows. */
function goalWindowTotals(
  rows: Array<RecordLike>,
  goal: CampaignGoal,
): GoalWindowTotals {
  const totals = { spend: 0, outcomes: 0, revenue: 0 };
  for (const row of rows) {
    const data = row.data || {};
    totals.spend += getSpendFromData(data);
    totals.outcomes += goalResultCount(data, goal) ?? 0;
    totals.revenue += adsRowOutcomes(data, goal).revenue;
  }
  return totals;
}

/** `value` rounded to `digits` decimals; null stays null. */
function roundMetric(value: number | null, digits = 2): number | null {
  if (value === null || Number.isNaN(value)) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** True for a campaign-level ads row (rows without a level count as campaign). */
function isCampaignLevelAdsRow(
  data: Record<string, unknown> | null | undefined,
): boolean {
  const level = String(data?.entity_level || "campaign").toLowerCase();
  return level === "campaign";
}

/**
 * Aggregate 7d + prior-window metrics for one campaign goal from CRM rows.
 * Spend, results and revenue are the report's (getSpendFromData,
 * goalResultCount, adsRowOutcomes): purchases and revenue for ecommerce, leads
 * for leads. The caller passes the records whose campaign has that report goal.
 */
export function computeGoalMetricsFromRecords(
  records: Array<RecordLike>,
  goal: CampaignGoal,
  d7Str: string,
  d14Str: string,
): GoalMetricBundle {
  const recent = records.filter((row) => {
    if (!isCampaignLevelAdsRow(row.data || null)) {
      return false;
    }
    const date = typeof row.data?.date === "string" ? row.data.date : null;
    return date && date >= d14Str;
  });
  const current = goalWindowTotals(
    recent.filter(
      (row) => typeof row.data?.date === "string" && row.data.date >= d7Str,
    ),
    goal,
  );
  const previous = goalWindowTotals(
    recent.filter((row) => {
      const date = row.data?.date;
      return typeof date === "string" && date >= d14Str && date < d7Str;
    }),
    goal,
  );

  if (goal === "ecommerce") {
    const [roas, prevRoas] = [current, previous].map((totals) =>
      roasOf(totals.spend, totals.revenue, totals.outcomes),
    );
    const changePct =
      roas !== null && prevRoas !== null && prevRoas > 0
        ? ((roas - prevRoas) / prevRoas) * 100
        : null;
    return {
      spend: roundMetric(current.spend) ?? 0,
      outcomes: roundMetric(current.outcomes) ?? 0,
      revenue: roundMetric(current.revenue) ?? 0,
      efficiency: roundMetric(roas),
      changePct: roundMetric(changePct, 1),
    };
  }

  const cpl = current.outcomes > 0 ? current.spend / current.outcomes : null;
  const prevCpl =
    previous.outcomes > 0 ? previous.spend / previous.outcomes : null;
  const changePct =
    cpl !== null && prevCpl !== null && prevCpl > 0
      ? ((cpl - prevCpl) / prevCpl) * 100
      : null;
  return {
    spend: roundMetric(current.spend) ?? 0,
    outcomes: roundMetric(current.outcomes) ?? 0,
    revenue: 0,
    efficiency: roundMetric(cpl),
    changePct: roundMetric(changePct, 1),
  };
}
