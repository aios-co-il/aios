/**
 * The value filters of the share-link settings allow-list
 * (public-table-settings.ts): each keeps a value of the shape the shared pages
 * read and drops anything else.
 */

import type { PublicCampaignStates } from "./public-campaign-states.ts";

type PublicSettingScalar = string | number | boolean | null;

type TabFlag = boolean | number | string;

type RoiAmount = number | null;

export type PublicTableSettingValues = {
  campaign_type: PublicSettingScalar;
  currency: PublicSettingScalar;
  default_report_mode: PublicSettingScalar;
  use_woo_google_attribution: PublicSettingScalar;
  shared_tabs: Record<string, TabFlag>;
  sharedTabs: Record<string, TabFlag>;
  targetDomain: PublicSettingScalar;
  linkedGscLangFilter: PublicSettingScalar;
  manual_roi: { closures?: RoiAmount; revenue?: RoiAmount };
  pulse_campaign_goals: Record<string, string>;
  operational_campaign_states: PublicCampaignStates;
};

const MAX_TEXT_LENGTH = 256;

const MAX_GOAL_LENGTH = 32;

/** A non-null, non-array object literal (prototype is Object.prototype). */
export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/** A short text, number, boolean or null. Objects and long text are dropped. */
export function scalar(value: unknown): PublicSettingScalar | undefined {
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string" && value.length <= MAX_TEXT_LENGTH) {
    return value;
  }
  return undefined;
}

/** The forms of a tab flag that parseSharedReportTabs reads. */
export function isTabFlag(value: unknown): value is TabFlag {
  return (
    typeof value === "boolean" ||
    value === 0 ||
    value === 1 ||
    value === "true" ||
    value === "false"
  );
}

/** A goal label short enough to be a goal name, not free text. */
export function isGoal(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_GOAL_LENGTH;
}

/** A finite number or null, the forms ManualROICard reads. */
function isRoiAmount(value: unknown): value is RoiAmount {
  return (
    value === null || (typeof value === "number" && Number.isFinite(value))
  );
}

/** The entries of an object whose key is short and whose value passes `keep`. */
export function entriesWhere<T>(keep: (value: unknown) => value is T) {
  return (value: unknown): Record<string, T> | undefined => {
    if (!isPlainObject(value)) {
      return undefined;
    }
    const out: Record<string, T> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (key.length <= MAX_TEXT_LENGTH && keep(entry)) {
        out[key] = entry;
      }
    }
    return out;
  };
}

/** closures and revenue from manual_roi; any other field is dropped. */
export function manualRoi(
  value: unknown,
): PublicTableSettingValues["manual_roi"] | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }
  const out: PublicTableSettingValues["manual_roi"] = {};
  if (isRoiAmount(value.closures)) {
    out.closures = value.closures;
  }
  if (isRoiAmount(value.revenue)) {
    out.revenue = value.revenue;
  }
  return out;
}
