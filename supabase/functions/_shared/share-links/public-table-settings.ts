/**
 * Report share links (public-dashboard, public-table) answer anyone holding the
 * link. `crm_tables.integration_settings` mixes display choices with
 * credentials (webhook_secret, tokens, API keys), so a public response carries
 * only the settings the shared pages read, through `toPublicTableSettings`.
 *
 * The keys come from src/pages/SharedDashboard.tsx, src/pages/SharedTable.tsx
 * and the helpers they call:
 * - campaign_type: reportCampaignGoalOf (isFacebookLeadsOnlyTable,
 *   isEcommerceReportTable, googleReportFallbackGoal),
 *   weeklySourceModesForTables, resolveAnalyticsReportMode, SharedTable mode
 * - currency: resolveDashboardCurrency, SharedTable currency formatting
 * - default_report_mode: resolveAnalyticsReportMode
 * - use_woo_google_attribution: shouldUseGoogleWooAttributionOverlay
 * - shared_tabs / sharedTabs: parseSharedReportTabs
 * - targetDomain: SharedTable monthly work header
 * - linkedGscLangFilter: SharedTable SEO keyword language filter
 * - manual_roi: SharedTable ManualROICard (closures, revenue)
 * - pulse_campaign_goals: per-campaign goal overrides (short goal labels).
 *   Nothing on develop reads them yet; they are for the shared dashboard's
 *   Google Ads goal split (AIO-217).
 * - operational_campaign_states: reportOffLookup marks a paused, removed or ended
 *   campaign "כבוי". Only each campaign's status is kept; its name and the
 *   status reasons stay private.
 *
 * Left out on purpose because no shared page reads them: last_sync_at,
 * last_sync_outcome (its error text can quote credentials) and labels.
 *
 * A new read on a shared page needs its key here;
 * src/pages/SharedPages.publicSettings.test.ts checks that the shared-page
 * helpers decide the same with the filtered settings as with the stored ones,
 * and that no file the shared pages import reads a key missing from this list.
 */

import { campaignStatuses } from "./public-campaign-states.ts";
import {
  entriesWhere,
  isGoal,
  isPlainObject,
  isTabFlag,
  manualRoi,
  type PublicTableSettingValues,
  scalar,
} from "./public-setting-filters.ts";

export { isPlainObject } from "./public-setting-filters.ts";

type PublicTableSettings = Partial<PublicTableSettingValues>;

/**
 * The part of a table's `integration_settings` that a share link may return.
 * Anything not on the list, and any value of an unexpected shape, is dropped.
 */
export function toPublicTableSettings(settings: unknown): PublicTableSettings {
  if (!isPlainObject(settings)) {
    return {};
  }
  const out: PublicTableSettings = {};
  for (const key of PUBLIC_TABLE_SETTINGS_KEYS) {
    copyFiltered(out, settings, key);
  }
  // parseSharedReportTabs reads `shared_tabs ?? sharedTabs`, so a stored
  // shared_tabs, even one it ignores (an array or text shows every tab), means
  // the legacy sharedTabs is never read. Without this, dropping a malformed
  // shared_tabs would let sharedTabs hide tabs the stored settings show.
  if (settings.shared_tabs != null) {
    delete out.sharedTabs;
  }
  return out;
}

/** Copies `key` when its filter keeps the value. */
function copyFiltered<K extends keyof PublicTableSettingValues>(
  out: PublicTableSettings,
  settings: Record<string, unknown>,
  key: K,
): void {
  const value = PUBLIC_SETTING_FILTERS[key](settings[key]);
  if (value !== undefined) {
    out[key] = value;
  }
}

const PUBLIC_SETTING_FILTERS: {
  [K in keyof PublicTableSettingValues]: (
    value: unknown,
  ) => PublicTableSettingValues[K] | undefined;
} = {
  campaign_type: scalar,
  currency: scalar,
  default_report_mode: scalar,
  use_woo_google_attribution: scalar,
  shared_tabs: entriesWhere(isTabFlag),
  sharedTabs: entriesWhere(isTabFlag),
  targetDomain: scalar,
  linkedGscLangFilter: scalar,
  manual_roi: manualRoi,
  pulse_campaign_goals: entriesWhere(isGoal),
  operational_campaign_states: campaignStatuses,
};

/** Every `integration_settings` key a share link may return. */
export const PUBLIC_TABLE_SETTINGS_KEYS = Object.freeze(
  Object.keys(PUBLIC_SETTING_FILTERS) as Array<keyof PublicTableSettingValues>,
);
