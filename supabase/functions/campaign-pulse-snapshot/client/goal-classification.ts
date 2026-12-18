/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  classifyCampaignPulseStatus,
  goalRecentRecordCount,
  goalTables,
  reportTableGoal,
} from "../../_shared/campaign-pulse.ts";
import { clientNoResultsWindow } from "../client-no-results.ts";
import type { pulseClientWindows } from "../client-windows.ts";

type Goal = "leads" | "ecommerce";
type GoalMetrics = {
  spend: number;
  outcomes: number;
  efficiency: number | null;
  changePct: number | null;
};

/** A client's records and tables, split by the goal each one counts toward. */
export type ClientGoalInput = {
  client: any;
  records: Array<any>;
  goalOf: (row: any) => string | undefined;
  recordsByGoal: Record<Goal, Array<any>>;
  metricsByGoal: Record<Goal, GoalMetrics>;
  activeTables: Array<any>;
  configuredForClient: Array<any>;
  goalMode: string;
  stoppedCount: number;
  now: Date;
  windows: ReturnType<typeof pulseClientWindows>;
};

export type GoalClassification = ReturnType<typeof classifyCampaignPulseStatus>;

/** Classifies the client's lead and ecommerce sides on their own. */
export function classifyClientGoals(input: ClientGoalInput) {
  return {
    leadClassification: classifyGoal(input, "leads"),
    ecommerceClassification: classifyGoal(input, "ecommerce"),
  };
}

function classifyGoal(input: ClientGoalInput, goal: Goal) {
  const { client, records, goalOf, activeTables, goalMode, now, windows } =
    input;
  const goalRecords = input.recordsByGoal[goal];
  const metrics = input.metricsByGoal[goal];
  const isEcommerce = goal === "ecommerce";
  const tables = goalTables(activeTables, goal, goalRecords);
  return classifyCampaignPulseStatus({
    activeTables: tables,
    hasConfiguredCampaignTable:
      tables.length > 0 ||
      input.configuredForClient.some(
        (table: any) => reportTableGoal(table) === goal,
      ),
    recentRecordCount: goalRecentRecordCount({
      records,
      goal,
      tables,
      goalOf,
      sinceYmd: windows.recent30Start,
    }),
    isEcommerce,
    spend7: metrics.spend,
    leads7: isEcommerce ? 0 : metrics.outcomes,
    purchases7: isEcommerce ? metrics.outcomes : 0,
    roas: isEcommerce ? metrics.efficiency : null,
    cplChangePct: isEcommerce ? null : metrics.changePct,
    stoppedCampaignCount:
      (goalMode === "ecommerce") === isEcommerce ? input.stoppedCount : 0,
    nowMs: now.getTime(),
    noResultsWindow: clientNoResultsWindow(
      client,
      goalRecords,
      goal,
      windows.end,
    ),
  });
}
