import type { AlertFilter } from "./CampaignAlertsTypes";

export const ALERT_FILTERS = ["all", "critical", "warning", "info"] as const;

/** Whether the saved alert filter is one offered by the UI. */
export function isAlertFilter(value: string): value is AlertFilter {
  return (ALERT_FILTERS as ReadonlyArray<string>).includes(value);
}
