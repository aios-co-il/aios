import type { ReportAlert } from "./types";

// Statuses that indicate a real block by Meta (not manually paused).
const BLOCKED_STATUSES = [
  "WITH_ISSUES", // Campaign has issues
  "DISAPPROVED", // Policy violation
  "PENDING_BILLING_INFO", // Payment issues
  "ADSET_PAUSED", // Ad set has issues (could be budget/billing)
  "CAMPAIGN_PAUSED", // Could be due to issues
];

// Account statuses that indicate issues.
const BLOCKED_ACCOUNT_STATUSES = [
  "disabled", // Account disabled
  "unsettled", // Payment issues
  "pending_risk_review", // Security review
  "pending_settlement", // Settlement issues
  "closed", // Account closed
];

/** Why an ad account is blocked, or null when its status is not a block. */
export function accountBlockReason(
  status: string | undefined,
  disableReason?: string,
): string | null {
  if (!status || !BLOCKED_ACCOUNT_STATUSES.includes(status)) {
    return null;
  }
  switch (status) {
    case "disabled":
      return disableReason
        ? `חשבון מושבת - ${disableReason}`
        : "חשבון פרסום מושבת - הפרת מדיניות";
    case "unsettled":
      return "בעיית תשלום - יש להסדיר את האשראי";
    case "pending_risk_review":
      return "החשבון בבדיקת אבטחה";
    case "pending_settlement":
      return "ממתין להסדר תשלום";
    default:
      return "חשבון הפרסום נסגר";
  }
}

/**
 * Why Meta blocks a campaign, or null when it runs or the user paused it
 * (configured_status PAUSED is a manual pause, not a block).
 */
export function campaignBlockReason(
  effectiveStatus: unknown,
  configuredStatus: unknown,
): string | null {
  if (
    typeof effectiveStatus !== "string" ||
    !BLOCKED_STATUSES.includes(effectiveStatus) ||
    configuredStatus === "PAUSED"
  ) {
    return null;
  }
  switch (effectiveStatus) {
    case "WITH_ISSUES":
      return "קמפיין עם בעיות - יש לבדוק בממשק מטא";
    case "DISAPPROVED":
      return "קמפיין לא מאושר - הפרת מדיניות";
    case "PENDING_BILLING_INFO":
      return "בעיית אשראי - יש להזין פרטי תשלום";
    case "ADSET_PAUSED":
      return "מערך מודעות מושהה - ייתכן בעיית תקציב";
    default:
      return 'קמפיין מושהה ע"י המערכת';
  }
}

/** Whether an alert reports blocks and missing data rather than a metric. */
export function isBlockingAlert(alert: ReportAlert): boolean {
  return (
    alert.comparison_type === "no_data" || alert.operator === "no_data_days"
  );
}

/** The fields of a blocking banner. */
export function blocked(reason: string) {
  return {
    currentValue: 0,
    previousValue: 0,
    changePercent: 0,
    isNegative: true,
    isBlocking: true,
    blockingReason: reason,
  };
}
