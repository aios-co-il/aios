import type { CampaignGoal, CampaignGoalMode } from "./goal-metrics.ts";
import type { PulseStatus } from "./sync-tables.ts";

export type PulseGoalRow = {
  client_id: string;
  client_name?: string | null;
  agency_id?: string | null;
  agency_name?: string | null;
  goal: CampaignGoal;
  campaign_goal_mode: CampaignGoalMode;
  status: PulseStatus;
  spend_7d: number;
  outcomes_7d: number;
  efficiency: number | null;
  change_pct: number | null;
  efficiency_kind: "cpl" | "roas";
  flags: Array<string>;
  data_fresh_through?: string | null;
  calculated_at?: string | null;
  last_meta_change_at?: string | null;
  last_meta_change_type?: string | null;
  last_meta_change_actor?: string | null;
  last_meta_change_object?: string | null;
  meta_change_availability?: string | null;
};

export type SnapshotExpandable = {
  client_id: string;
  client_name?: string | null;
  agency_id?: string | null;
  agency_name?: string | null;
  status: PulseStatus;
  campaign_goal_mode?: CampaignGoalMode | null;
  is_ecommerce?: boolean | null;
  spend_7d?: number | null;
  lead_spend_7d?: number | null;
  ecommerce_spend_7d?: number | null;
  leads_7d?: number | null;
  purchases_7d?: number | null;
  cpl_7d?: number | null;
  cpl_change_pct?: number | null;
  roas_7d?: number | null;
  roas_change_pct?: number | null;
  lead_goal_status?: PulseStatus | null;
  ecommerce_goal_status?: PulseStatus | null;
  flags?: Array<string> | null;
  data_fresh_through?: string | null;
  calculated_at?: string | null;
  last_meta_change_at?: string | null;
  last_meta_change_type?: string | null;
  last_meta_change_actor?: string | null;
  last_meta_change_object?: string | null;
  meta_change_availability?: string | null;
};

/** The snapshot's goal mode, falling back to its ecommerce flag. */
function snapshotGoalMode(row: SnapshotExpandable): CampaignGoalMode {
  if (row.campaign_goal_mode) {
    return row.campaign_goal_mode;
  }
  return row.is_ecommerce ? "ecommerce" : "leads";
}

/** Expand one snapshot into one or two dashboard / WhatsApp goal rows. */
export function expandSnapshotToGoalRows(
  row: SnapshotExpandable,
): Array<PulseGoalRow> {
  const mode = snapshotGoalMode(row);
  const shared = {
    client_id: row.client_id,
    client_name: row.client_name ?? null,
    agency_id: row.agency_id ?? null,
    agency_name: row.agency_name ?? null,
    campaign_goal_mode: mode,
    flags: Array.isArray(row.flags) ? row.flags : [],
    data_fresh_through: row.data_fresh_through ?? null,
    calculated_at: row.calculated_at ?? null,
    last_meta_change_at: row.last_meta_change_at ?? null,
    last_meta_change_type: row.last_meta_change_type ?? null,
    last_meta_change_actor: row.last_meta_change_actor ?? null,
    last_meta_change_object: row.last_meta_change_object ?? null,
    meta_change_availability: row.meta_change_availability ?? null,
  };

  const leadRow: PulseGoalRow = {
    ...shared,
    goal: "leads",
    status: (row.lead_goal_status ??
      (mode !== "ecommerce" ? row.status : "healthy")) as PulseStatus,
    spend_7d: Number(
      row.lead_spend_7d ?? (mode === "ecommerce" ? 0 : row.spend_7d) ?? 0,
    ),
    outcomes_7d: Number(row.leads_7d ?? 0),
    efficiency:
      row.cpl_7d === null || row.cpl_7d === undefined
        ? null
        : Number(row.cpl_7d),
    change_pct:
      row.cpl_change_pct === null || row.cpl_change_pct === undefined
        ? null
        : Number(row.cpl_change_pct),
    efficiency_kind: "cpl",
  };

  const ecommerceRow: PulseGoalRow = {
    ...shared,
    goal: "ecommerce",
    status: (row.ecommerce_goal_status ??
      (mode !== "leads" ? row.status : "healthy")) as PulseStatus,
    spend_7d: Number(
      row.ecommerce_spend_7d ?? (mode === "leads" ? 0 : row.spend_7d) ?? 0,
    ),
    outcomes_7d: Number(row.purchases_7d ?? 0),
    efficiency:
      row.roas_7d === null || row.roas_7d === undefined
        ? null
        : Number(row.roas_7d),
    change_pct:
      row.roas_change_pct === null || row.roas_change_pct === undefined
        ? null
        : Number(row.roas_change_pct),
    efficiency_kind: "roas",
  };

  if (mode === "hybrid") {
    return [leadRow, ecommerceRow];
  }
  if (mode === "ecommerce") {
    return [ecommerceRow];
  }
  return [leadRow];
}

/** Every snapshot expanded into its goal rows. */
export function expandSnapshotsToGoalRows<T extends SnapshotExpandable>(
  rows: Array<T>,
): Array<PulseGoalRow> {
  return rows.flatMap((row) => expandSnapshotToGoalRows(row));
}

/** The Hebrew label of a campaign goal. */
export function goalLabel(goal: CampaignGoal): string {
  return goal === "ecommerce" ? "איקומרס" : "לידים";
}

export type PulseCampaignBreakdownRow = {
  goal?: string | null;
  status?: string | null;
  alert_eligible?: boolean | null;
  campaign_name?: string | null;
  client_name?: string | null;
  status_reason?: string | null;
  /** paused / removed / ended: the campaign does not run. */
  delivery_status?: string | null;
};
