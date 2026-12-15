import {
  type PulsePlatform,
  pulsePlatformOf,
} from "@functions/_shared/pulse/platforms.ts";
import { goalLabel } from "./format";
import type {
  CampaignGoalMode,
  PulseCampaignTable,
  PulseGoalDisplayRow,
  PulsePlatformDisplayRow,
  PulseSnapshotRow,
  PulseStatus,
} from "./types";

function resolveLastSyncAt(table: PulseCampaignTable): string | null {
  const settings = table.integration_settings || {};
  const candidates = [table.last_sync_at, settings.last_sync_at]
    .map((value) => (typeof value === "string" && value.trim() ? value : null))
    .filter((value): value is string => !!value);
  if (!candidates.length) {
    return null;
  }
  return candidates.sort(
    (a, b) => new Date(b).getTime() - new Date(a).getTime(),
  )[0];
}

/** One active table per platform — freshest sync wins. */
export function pickFreshestTablePerPlatform(
  tables: Array<PulseCampaignTable>,
): Array<PulseCampaignTable> {
  const best = new Map<PulsePlatform, PulseCampaignTable>();
  for (const table of tables) {
    if (table.campaign_active === false) {
      continue;
    }
    const key = pulsePlatformOf(table.integration_type);
    if (!key) {
      continue;
    }
    const prev = best.get(key);
    if (!prev) {
      best.set(key, table);
      continue;
    }
    const prevTs = resolveLastSyncAt(prev);
    const nextTs = resolveLastSyncAt(table);
    if (!prevTs && nextTs) {
      best.set(key, table);
      continue;
    }
    if (
      prevTs &&
      nextTs &&
      new Date(nextTs).getTime() > new Date(prevTs).getTime()
    ) {
      best.set(key, table);
    }
  }
  return Array.from(best.values());
}

export function roundMetric(value: number | null, digits = 2): number | null {
  if (value === null || Number.isNaN(value)) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function platformGoalLabel(
  row: Pick<PulsePlatformDisplayRow, "platformLabel" | "goal">,
): string {
  return `${row.platformLabel} · ${goalLabel(row.goal)}`;
}

function snapshotGoalMode(row: PulseSnapshotRow): CampaignGoalMode {
  if (row.campaign_goal_mode) {
    return row.campaign_goal_mode;
  }
  return row.is_ecommerce ? "ecommerce" : "leads";
}

export function expandPulseSnapshotToGoalRows(
  snapshot: PulseSnapshotRow,
): Array<PulseGoalDisplayRow> {
  const mode = snapshotGoalMode(snapshot);
  const shared = {
    client_id: snapshot.client_id,
    campaign_goal_mode: mode,
    flags: Array.isArray(snapshot.flags) ? snapshot.flags : [],
    data_fresh_through: snapshot.data_fresh_through,
    calculated_at: snapshot.calculated_at,
    last_meta_change_at: snapshot.last_meta_change_at,
    last_meta_change_type: snapshot.last_meta_change_type,
    last_meta_change_actor: snapshot.last_meta_change_actor,
    last_meta_change_object: snapshot.last_meta_change_object,
    meta_change_availability: snapshot.meta_change_availability,
  };

  const leadRow: PulseGoalDisplayRow = {
    ...shared,
    rowKey: `${snapshot.client_id}:leads`,
    goal: "leads",
    status: (snapshot.lead_goal_status ??
      (mode !== "ecommerce" ? snapshot.status : "healthy")) as PulseStatus,
    spend_7d: Number(
      snapshot.lead_spend_7d ??
        (mode === "ecommerce" ? 0 : snapshot.spend_7d) ??
        0,
    ),
    outcomes_7d: Number(snapshot.leads_7d ?? 0),
    efficiency:
      snapshot.cpl_7d === null || snapshot.cpl_7d === undefined
        ? null
        : Number(snapshot.cpl_7d),
    change_pct:
      snapshot.cpl_change_pct === null || snapshot.cpl_change_pct === undefined
        ? null
        : Number(snapshot.cpl_change_pct),
    efficiency_kind: "cpl",
  };

  const ecommerceRow: PulseGoalDisplayRow = {
    ...shared,
    rowKey: `${snapshot.client_id}:ecommerce`,
    goal: "ecommerce",
    status: (snapshot.ecommerce_goal_status ??
      (mode !== "leads" ? snapshot.status : "healthy")) as PulseStatus,
    spend_7d: Number(
      snapshot.ecommerce_spend_7d ??
        (mode === "leads" ? 0 : snapshot.spend_7d) ??
        0,
    ),
    outcomes_7d: Number(snapshot.purchases_7d ?? 0),
    efficiency:
      snapshot.roas_7d === null || snapshot.roas_7d === undefined
        ? null
        : Number(snapshot.roas_7d),
    change_pct:
      snapshot.roas_change_pct === null ||
      snapshot.roas_change_pct === undefined
        ? null
        : Number(snapshot.roas_change_pct),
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
