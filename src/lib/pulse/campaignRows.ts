import {
  dedupePulseCampaignRows,
  type PulseCampaignGoalRow,
  resolveCampaignDeliveryStatus,
} from "@/lib/pulseCampaignGoals";
import type {
  PulseCampaignDeliveryHint,
  PulseCampaignTable,
  PulseSnapshotRow,
} from "./types";

/** Precomputed per-campaign rows persisted on campaign_pulse_snapshots. */
export function collectCampaignBreakdownFromSnapshots(
  snapshots: Array<PulseSnapshotRow>,
): Array<PulseCampaignGoalRow> {
  const rows: Array<PulseCampaignGoalRow> = [];
  for (const snapshot of snapshots) {
    if (!Array.isArray(snapshot.campaign_breakdown)) {
      continue;
    }
    rows.push(...snapshot.campaign_breakdown);
  }
  return rows;
}

/** Pulse dashboard only tracks campaigns that spent in the current window. */
export function filterPulseCampaignRowsWithSpend(
  rows: Array<PulseCampaignGoalRow>,
): Array<PulseCampaignGoalRow> {
  return rows.filter((row) => (row.spend_7d || 0) > 0);
}

const PAUSED_ROW_PATCH = {
  status: "healthy" as const,
  status_tier: "normal" as const,
  status_reason: "קמפיין מושהה — אין הוצאה פעילה שדורשת טיפול",
  alert_eligible: false,
};

/** Apply delivery status + paused/removed/ended criteria without a full crm_records rebuild. */
export function rehydrateCampaignBreakdownRows(
  rows: Array<PulseCampaignGoalRow>,
  tables: Array<PulseCampaignTable>,
  hints: Array<PulseCampaignDeliveryHint> = [],
): Array<PulseCampaignGoalRow> {
  const settingsByTable = new Map(
    tables.map((table) => [table.id, table.integration_settings || {}]),
  );
  const hintByKey = new Map<string, PulseCampaignDeliveryHint>();
  for (const hint of hints) {
    const key = `${hint.table_id}:${hint.campaign_id}`;
    const prev = hintByKey.get(key);
    if (!prev || hint.date > prev.date) {
      hintByKey.set(key, hint);
    }
  }

  return dedupePulseCampaignRows(
    rows.map((row) => {
      const settings = settingsByTable.get(row.table_id) || {};
      const hint = row.campaign_id
        ? hintByKey.get(`${row.table_id}:${row.campaign_id}`)
        : undefined;
      const delivery_status =
        row.delivery_status && row.delivery_status !== "unknown"
          ? row.delivery_status
          : resolveCampaignDeliveryStatus(
              {
                campaign_id: row.campaign_id,
                effective_status: hint?.effective_status,
                configured_status: hint?.effective_status,
              },
              settings,
            );
      let next: PulseCampaignGoalRow = { ...row, delivery_status };
      if (delivery_status === "paused") {
        next = { ...next, ...PAUSED_ROW_PATCH };
      } else if (delivery_status === "removed") {
        next = {
          ...next,
          status: "healthy",
          status_tier: "normal",
          status_reason: "קמפיין הוסר/לא פעיל",
          alert_eligible: false,
        };
      } else if (delivery_status === "ended") {
        next = {
          ...next,
          status: "healthy",
          status_tier: "normal",
          status_reason: "קמפיין הסתיים",
          alert_eligible: false,
        };
      }
      return next;
    }),
  );
}
