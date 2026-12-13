import {
  reportCampaignKey,
  type ReportCampaignGoal,
} from "@/lib/campaignGoals";
import {
  addAdsFigures,
  emptyReportFigures,
  type ReportFigures,
} from "../metrics/reportFigures";
import type {
  ReportCampaignRow,
  ReportChannel,
  ReportPeriodScope,
} from "./reportData";
import { adsRowFigures } from "./adsRowFigures";
import { addToDay, datedDays } from "./scopeDays";

/** One scope being added up, row by row. */
export type ScopeAccumulator = {
  figures: ReportFigures;
  channels: Map<ReportChannel, ReportFigures>;
  days: Map<string, ReportFigures>;
  channelDays: Map<ReportChannel, Map<string, ReportFigures>>;
  campaigns: Map<string, ReportCampaignRow>;
};

/** One campaign-level ads row, its goal and channel. */
export type GoalAdsRow = {
  tableId: string;
  data: Record<string, unknown>;
  goal: ReportCampaignGoal;
  channel: ReportChannel;
  /** Whether the campaign is off, by the reports' on/off rule (campaignOffKeys). */
  off: boolean;
};

/** An empty accumulator. */
export function newScopeAccumulator(): ScopeAccumulator {
  return {
    figures: emptyReportFigures(),
    channels: new Map(),
    days: new Map(),
    channelDays: new Map(),
    campaigns: new Map(),
  };
}

/** Adds one ads row to the scope's totals, channel, day and campaign. */
export function accumulateAdsRow(acc: ScopeAccumulator, row: GoalAdsRow) {
  const figures = adsRowFigures(row.data, row.goal);
  const date = String(row.data.date ?? "");
  acc.figures = addAdsFigures(acc.figures, figures);
  acc.channels.set(
    row.channel,
    addAdsFigures(
      acc.channels.get(row.channel) ?? emptyReportFigures(),
      figures,
    ),
  );
  addToDay(acc.days, date, figures);
  const channelDays = acc.channelDays.get(row.channel) ?? new Map();
  addToDay(channelDays, date, figures);
  acc.channelDays.set(row.channel, channelDays);
  addToCampaign(acc, row, figures);
}

/** The accumulator as a period scope: channels and campaigns by spend. */
export function finishScope(acc: ScopeAccumulator): ReportPeriodScope {
  return {
    figures: acc.figures,
    channels: [...acc.channels]
      .map(([channel, figures]) => ({ channel, figures }))
      .sort((a, b) => b.figures.spend - a.figures.spend),
    daily: datedDays(acc.days),
    dailyByChannel: [...acc.channelDays].map(([channel, days]) => ({
      channel,
      daily: datedDays(days),
    })),
    campaigns: [...acc.campaigns.values()].sort(
      (a, b) => b.figures.spend - a.figures.spend,
    ),
  };
}

/** Adds the row to its campaign, marked on or off by the reports' rule. */
function addToCampaign(
  acc: ScopeAccumulator,
  row: GoalAdsRow,
  figures: ReportFigures,
) {
  const key = reportCampaignRowKey(row.tableId, row.data);
  const campaign = acc.campaigns.get(key) ?? {
    key,
    name: String(row.data.campaign_name || reportCampaignKey(row.data)),
    channel: row.channel,
    on: !row.off,
    figures: emptyReportFigures(),
  };
  campaign.figures = addAdsFigures(campaign.figures, figures);
  acc.campaigns.set(key, campaign);
}

/** A campaign's key in the report: its table and campaign. */
export function reportCampaignRowKey(
  tableId: string,
  data: Record<string, unknown>,
): string {
  return `${tableId}:${reportCampaignKey(data)}`;
}
