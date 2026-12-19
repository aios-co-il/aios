import { hasRepeatedSyncFailures } from "../ads-sync/freshness.ts";

export const CAMPAIGN_SERVICES = new Set(["ppc_meta", "ppc_google"]);
export const CAMPAIGN_TABLE_TYPES = [
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
] as const;
/** Alert types worth interrupting someone's morning for. */
export const PULSE_CRITICAL_ALERT_TYPES = [
  "campaign_stopped",
  "ad_disapproved",
] as const;
/**
 * The ads syncs run every 3 hours from 05:00 to 17:00 UTC (ADS_SYNC_SCHEDULES),
 * so the overnight gap is 12h and a missed evening run leaves about 15h.
 * 18h produced false "sync old" for healthy Google/Meta tables.
 * 30h covers a full day + buffer without hiding truly abandoned syncs.
 */
export const STALE_SYNC_MS = 30 * 60 * 60 * 1000;

/** inactive = every campaign of the client is paused or ended. */
export type PulseStatus =
  "healthy" | "warning" | "critical" | "no_data" | "inactive";

export type CampaignTableLike = {
  id?: string;
  integration_type?: string | null;
  category?: string | null;
  campaign_active?: boolean | null;
  last_sync_at?: string | null;
  integration_settings?: Record<string, unknown> | null;
};

/** Prefer the freshest of column vs settings last_sync_at. */
export function resolveLastSyncAt(table: CampaignTableLike): string | null {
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

/**
 * Stale = a day of scheduled runs in a row failed or came back empty
 * (SYNC_FAILURES_BEFORE_ALERT), or no successful write within `staleMs` (the
 * syncs stopped running). A shorter streak is not stale, so a transient platform
 * error (a rate limit, an outage of a few hours) raises no connection alert; the
 * report pages show it at once.
 */
export function isSyncStale(
  table: CampaignTableLike,
  nowMs = Date.now(),
  staleMs = STALE_SYNC_MS,
): boolean {
  if (hasRepeatedSyncFailures(table)) {
    return true;
  }
  const lastSync = resolveLastSyncAt(table);
  if (!lastSync) {
    return true;
  }
  const ts = new Date(lastSync).getTime();
  if (Number.isNaN(ts)) {
    return true;
  }
  return nowMs - ts > staleMs;
}

/** The platform name shown for a table's integration type ("Google", "Meta"). */
export function platformLabel(
  integrationType: string | null | undefined,
): string {
  if (integrationType === "google_ads") {
    return "Google";
  }
  if (
    integrationType === "facebook_insights" ||
    integrationType === "facebook_ecommerce"
  ) {
    return "Meta";
  }
  return String(integrationType || "unknown");
}

/** The platform key of a table's integration type, null when it is not an ads table. */
export function platformKey(
  integrationType: string | null | undefined,
): "meta" | "google" | null {
  if (integrationType === "google_ads") {
    return "google";
  }
  if (
    integrationType === "facebook_insights" ||
    integrationType === "facebook_ecommerce"
  ) {
    return "meta";
  }
  return null;
}

/**
 * Per platform, keep only the freshest active table. Abandoned duplicate Meta
 * tables (e.g. old facebook_ecommerce alongside a fresh insights/ecommerce row)
 * must not flag a healthy connection.
 */
export function pickFreshestTablePerPlatform(
  tables: Array<CampaignTableLike>,
): Array<CampaignTableLike> {
  const best = new Map<string, CampaignTableLike>();
  for (const table of tables) {
    if (table.campaign_active === false) {
      continue;
    }
    const key = platformKey(table.integration_type);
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
