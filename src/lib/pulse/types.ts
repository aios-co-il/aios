import type { PulseCampaignGoalRow } from "@/lib/pulseCampaignGoals";
import type { PulsePlatform } from "@functions/_shared/pulse/platforms.ts";

/** inactive = every campaign of the client is paused or ended. */
export type PulseStatus =
  "healthy" | "warning" | "critical" | "no_data" | "inactive";

export type PulsePeriod = "last_7_days" | "this_week" | "last_week";

export const PULSE_PERIOD_OPTIONS: Array<{
  value: PulsePeriod;
  label: string;
}> = [
  { value: "last_7_days", label: "7 ימים אחרונים" },
  { value: "this_week", label: "השבוע" },
  { value: "last_week", label: "שבוע שעבר" },
];

export type PulseSnapshotRow = {
  client_id: string;
  agency_id: string | null;
  status: PulseStatus;
  campaign_goal_mode?: CampaignGoalMode | null;
  is_ecommerce: boolean | null;
  spend_7d: number | null;
  lead_spend_7d?: number | null;
  ecommerce_spend_7d?: number | null;
  leads_7d: number | null;
  cpl_7d: number | null;
  cpl_change_pct: number | null;
  purchases_7d: number | null;
  revenue_7d: number | null;
  roas_7d: number | null;
  roas_change_pct?: number | null;
  lead_goal_status?: PulseStatus | null;
  ecommerce_goal_status?: PulseStatus | null;
  campaign_breakdown?: Array<PulseCampaignGoalRow> | null;
  flags: Array<string> | null;
  data_fresh_through: string | null;
  calculated_at: string | null;
  last_meta_change_at: string | null;
  last_meta_change_type: string | null;
  last_meta_change_actor: string | null;
  last_meta_change_object: string | null;
  meta_change_availability: string | null;
  last_client_call_at: string | null;
  last_client_call_by: string | null;
};

export type CampaignGoal = "leads" | "engagement" | "ecommerce";

export type CampaignGoalMode = CampaignGoal | "hybrid";

export type PulseGoalDisplayRow = {
  rowKey: string;
  client_id: string;
  goal: CampaignGoal;
  campaign_goal_mode: CampaignGoalMode;
  status: PulseStatus;
  spend_7d: number;
  outcomes_7d: number;
  efficiency: number | null;
  change_pct: number | null;
  efficiency_kind: "cpl" | "roas";
  flags: Array<string>;
  data_fresh_through: string | null;
  calculated_at: string | null;
  last_meta_change_at: string | null;
  last_meta_change_type: string | null;
  last_meta_change_actor: string | null;
  last_meta_change_object: string | null;
  meta_change_availability: string | null;
};

export type PulseOverrideRow = {
  id: string;
  client_id: string;
  tenant_id: string;
  algorithm_status: string;
  override_status: "green" | "yellow" | "red";
  reason: string;
  algorithm_flags: Array<string> | null;
  algorithm_metrics: Record<string, unknown> | null;
  snapshot_calculated_at: string | null;
  created_by: string | null;
  created_at: string;
  cleared_at: string | null;
};

export type PulseCampaignTable = {
  id: string;
  client_id: string;
  integration_type: string | null;
  category?: string | null;
  campaign_active?: boolean | null;
  last_sync_at?: string | null;
  integration_settings?: Record<string, unknown> | null;
};

export type PulseCrmRecord = {
  table_id: string;
  data?: Record<string, unknown> | null;
};

export type PulsePlatformDisplayRow = PulseGoalDisplayRow & {
  platform: PulsePlatform;
  platformLabel: string;
};

export type PulseCampaignDeliveryHint = {
  table_id: string;
  campaign_id: string;
  effective_status: string | null;
  date: string;
};

export type PulseClientGoalRollup = {
  rowKey: string;
  client_id: string;
  platform: PulsePlatform;
  platformLabel: string;
  goal: CampaignGoal;
  status: PulseStatus;
  status_reason: string;
  spend_7d: number;
  outcomes_7d: number | null;
  revenue_7d: number;
  efficiency: number | null;
  change_pct: number | null;
  efficiency_kind: "cpl" | "roas" | "cost_per_result";
  flags: Array<string>;
  data_fresh_through: string | null;
  calculated_at: string | null;
  last_meta_change_at: string | null;
  last_meta_change_type: string | null;
  last_meta_change_actor: string | null;
  last_meta_change_object: string | null;
  meta_change_availability: string | null;
  last_client_call_at: string | null;
  last_client_call_by: string | null;
  last_campaign_change_at: string | null;
  campaigns: Array<PulseCampaignGoalRow>;
};

export type PulseCampaignAlertAck = {
  client_id?: string;
  campaign_id: string;
  campaign_name: string | null;
  acknowledged_at: string | null;
  created_at: string;
  alert_type: string;
};

export type PulsePeriodBounds = {
  startDate: string;
  endDate: string;
  prevStartDate: string;
  prevEndDate: string;
  label: string;
};
