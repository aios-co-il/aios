import type { AlertIntegrationSettings } from "../active-alerts/types";

/** Short account-block labels for the table card. */
const ACCOUNT_REASONS: Record<string, string> = {
  disabled: "חשבון פרסום מושבת - הפרת מדיניות",
  unsettled: "בעיית תשלום - יש להסדיר את האשראי",
  pending_risk_review: "החשבון בבדיקת אבטחה",
  pending_settlement: "ממתין להסדר תשלום",
  closed: "חשבון הפרסום נסגר",
};

/** Short campaign-block labels for the table card, by Meta effective_status. */
const CAMPAIGN_REASONS: Record<string, string> = {
  WITH_ISSUES: "קמפיין עם בעיות",
  DISAPPROVED: "הפרת מדיניות",
  PENDING_BILLING_INFO: "בעיית אשראי",
  ADSET_PAUSED: "מערך מודעות מושהה",
  CAMPAIGN_PAUSED: 'קמפיין מושהה ע"י המערכת',
};

/** The card's label for a blocked ad account, or null when it is not blocked. */
export function shortAccountReason(
  settings: AlertIntegrationSettings | undefined,
): string | null {
  return lookup(ACCOUNT_REASONS, settings?.account_status);
}

/**
 * The card's label for a campaign Meta blocks, or null when it runs or the
 * user paused it (configured_status PAUSED is a manual pause, not a block).
 */
export function shortCampaignReason(
  effectiveStatus: unknown,
  configuredStatus: unknown,
): string | null {
  return configuredStatus === "PAUSED"
    ? null
    : lookup(CAMPAIGN_REASONS, effectiveStatus);
}

/** A table's label for a status, without inherited keys. */
function lookup(table: Record<string, string>, status: unknown): string | null {
  return typeof status === "string" &&
    Object.prototype.hasOwnProperty.call(table, status)
    ? table[status]
    : null;
}
