import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import {
  type PulsePlatform,
  pulsePlatformShortName,
} from "@functions/_shared/pulse/platforms.ts";
import { roundMetric } from "./platformRows";
import { latestCampaignChange, metaChangeFields } from "./rollupChange";
import {
  rollupNeedsDeliveryHints,
  rollupStatusFromCampaigns,
} from "./rollupStatus";
import type {
  CampaignGoal,
  PulseClientGoalRollup,
  PulseSnapshotRow,
} from "./types";

/** One client × platform × goal group and what its row needs from around it. */
export type GoalGroup = {
  key: string;
  client_id: string;
  platform: PulsePlatform;
  goal: CampaignGoal;
  campaigns: Array<PulseCampaignGoalRow>;
  snapshot: PulseSnapshotRow | null;
  /** Delivery hints are still loading (and Meta table ids are known). */
  hintsPending: boolean;
  metaTableIds: Set<string> | undefined;
  liveElsewhere: boolean;
};

/** The dashboard row for one group: summed metrics, worst status, latest change. */
export function buildGoalRollup(group: GoalGroup): PulseClientGoalRollup {
  const { key, client_id, platform, goal, campaigns, snapshot } = group;
  const totals = sumCampaignMetrics(campaigns);
  const hintsPending = Boolean(
    group.hintsPending &&
    group.metaTableIds &&
    rollupNeedsDeliveryHints(campaigns, group.metaTableIds),
  );
  const { status, status_reason: statusReason } = rollupStatusFromCampaigns(
    campaigns,
    { deliveryHintsPending: hintsPending, liveElsewhere: group.liveElsewhere },
  );
  const last_campaign_change_at = latestCampaignChange(
    campaigns,
    platform,
    snapshot,
  );
  const freshestDates = campaigns
    .map((row) => row.data_fresh_through)
    .filter((value): value is string => !!value)
    .sort();
  return {
    rowKey: key,
    client_id,
    platform,
    platformLabel: pulsePlatformShortName(platform),
    goal,
    status,
    status_reason: statusReason,
    ...totals,
    efficiency: rollupEfficiency(
      goal,
      totals.spend_7d,
      totals.outcomes_7d,
      totals.revenue_7d,
    ),
    change_pct: spendWeightedTrend(campaigns),
    efficiency_kind:
      goal === "ecommerce"
        ? "roas"
        : goal === "engagement"
          ? "cost_per_result"
          : "cpl",
    flags: unhealthyReasons(campaigns),
    data_fresh_through:
      freshestDates.at(-1) ?? snapshot?.data_fresh_through ?? null,
    calculated_at: snapshot?.calculated_at ?? null,
    ...metaChangeFields(platform, snapshot, last_campaign_change_at),
    last_client_call_at: snapshot?.last_client_call_at ?? null,
    last_client_call_by: snapshot?.last_client_call_by ?? null,
    last_campaign_change_at,
    campaigns: campaigns.sort((a, b) =>
      a.campaign_name.localeCompare(b.campaign_name, "he"),
    ),
  };
}

/** Spend, outcomes (null when no campaign reports any) and revenue over the group. */
function sumCampaignMetrics(campaigns: Array<PulseCampaignGoalRow>) {
  const spend_7d = campaigns.reduce(
    (total, row) => total + (row.spend_7d || 0),
    0,
  );
  const outcomeValues = campaigns.map((row) => row.outcomes_7d);
  const hasAnyOutcome = outcomeValues.some((value) => value !== null);
  const outcomes_7d = hasAnyOutcome
    ? outcomeValues.reduce<number>((total, value) => total + (value ?? 0), 0)
    : null;
  const revenue_7d = campaigns.reduce(
    (total, row) => total + (row.revenue_7d || 0),
    0,
  );
  return { spend_7d, outcomes_7d, revenue_7d };
}

/** ROAS for ecommerce, otherwise cost per outcome; null when it cannot be computed. */
function rollupEfficiency(
  goal: CampaignGoal,
  spend: number,
  outcomes: number | null,
  revenue: number,
): number | null {
  if (goal === "ecommerce") {
    return spend > 0 ? roundMetric(revenue / spend) : null;
  }
  if (outcomes === null || outcomes <= 0) {
    return null;
  }
  return roundMetric(spend / outcomes);
}

/** Distinct reasons of the group's campaigns that are not healthy. */
function unhealthyReasons(
  campaigns: Array<PulseCampaignGoalRow>,
): Array<string> {
  return Array.from(
    new Set(
      campaigns.flatMap((row) =>
        row.status !== "healthy" && row.status_reason
          ? [row.status_reason]
          : [],
      ),
    ),
  );
}

/** The 7-day trend weighted by each campaign's spend, or null without spend. */
function spendWeightedTrend(
  campaigns: Array<PulseCampaignGoalRow>,
): number | null {
  let weighted = 0;
  let spend = 0;
  for (const row of campaigns) {
    if (row.trend_7d_pct === null || !row.spend_7d) {
      continue;
    }
    weighted += row.trend_7d_pct * row.spend_7d;
    spend += row.spend_7d;
  }
  return spend > 0 ? roundMetric(weighted / spend, 1) : null;
}
