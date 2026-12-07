/** Report types whose scheduled sync skips a switched-off table (`campaign_active = false`). */
const SYNCED_REPORT_TYPES = new Set([
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
  "google_analytics",
  "tiktok_content",
]);

/** Ad report types, labelled "campaign"; the rest are labelled "report". */
const AD_REPORT_TYPES = new Set([
  "facebook_insights",
  "facebook_ecommerce",
  "google_ads",
]);

type SwitchableTable = {
  integration_type?: string | null;
  campaign_active?: boolean | null;
};

/**
 * Whether a report table shows the on/off switch: every synced report type,
 * and any table that is switched off, so it can always be switched back on
 * (reactivating a client leaves its tables off).
 */
export function canSwitchReportSync(table: SwitchableTable): boolean {
  return (
    table.campaign_active === false ||
    SYNCED_REPORT_TYPES.has(table.integration_type ?? "")
  );
}

/** Whether the switch speaks of a campaign (ad reports) or a report. */
export function isAdReport(table: SwitchableTable): boolean {
  return AD_REPORT_TYPES.has(table.integration_type ?? "");
}

/** The badge text of a report's switch, e.g. "🟢 דוח פעיל". */
export function reportSwitchBadge(table: SwitchableTable): string {
  const on = table.campaign_active ?? true;
  const kind = isAdReport(table) ? "קמפיין" : "דוח";
  return `${on ? "🟢" : "⭕"} ${kind} ${on ? "פעיל" : "לא פעיל"}`;
}
