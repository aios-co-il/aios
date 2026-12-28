/**
 * Finding kinds of Carmen's manager round (AIO-251). The kind list and the
 * live statuses are also a CHECK and index predicates in the migrations that
 * ./migration-lists.ts names; kinds.test.ts keeps them in step.
 */

export const FINDING_KINDS = [
  // No collector emits these seven yet: the cost, platform alert and
  // reconciliation detectors are AIO-251 phase 2.
  "cost_spike",
  "roas_drop",
  // Pulse collector (campaign exceptions of the latest snapshot).
  "kpi_exception",
  "no_results_spend",
  // Still without a collector (AIO-251 phase 2).
  "platform_alert",
  "data_gap",
  "reconcile_mismatch",
  "reconcile_missing_day",
  "unmapped_spend",
  // Chat collector (AIO-252).
  "unanswered_request",
  "client_complaint",
  // Contact collector (AIO-253).
  "contact_not_logged",
  "no_contact",
  // Group update collector (AIO-254).
  "card_stale_group",
  // Chat collector (AIO-252).
  "unlinked_group",
  // The router's own routing gaps (recipients/data-findings.ts).
  "no_campaigner",
  "missing_phone",
  // Budget collector.
  "budget_change",
] as const;

export type FindingKind = (typeof FINDING_KINDS)[number];

export const FINDING_SEVERITIES = ["info", "warning", "critical"] as const;

export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

/** Statuses of a finding that is still open (the dedupe key covers these). */
export const FINDING_LIVE_STATUSES = [
  "open",
  "notified",
  "acknowledged",
  "snoozed",
] as const;

/** Live statuses the router still acts on (acknowledged stops the ladder). */
export const FINDING_ROUTABLE_STATUSES = [
  "open",
  "notified",
  "snoozed",
] as const;

/** Hebrew names for the feed and the settings screen. */
export const FINDING_KIND_LABELS_HE: Record<FindingKind, string> = {
  cost_spike: "עלייה בעלות",
  roas_drop: "ירידה ב־ROAS",
  kpi_exception: "חריגה מיעד",
  no_results_spend: "הוצאה בלי תוצאות",
  platform_alert: "התראת פלטפורמה",
  data_gap: "פער נתונים",
  reconcile_mismatch: "אי־התאמה לפלטפורמה",
  reconcile_missing_day: "יום חסר בנתונים",
  unmapped_spend: "הוצאה בחשבון לא משויך",
  unanswered_request: "בקשת לקוח בלי מענה",
  client_complaint: "תלונת לקוח",
  contact_not_logged: "שיחה שלא תועדה",
  no_contact: "אין קשר עם הלקוח",
  card_stale_group: "עדכון קבוצה שלא נרשם בכרטיס",
  unlinked_group: "קבוצה לא משויכת ללקוח",
  no_campaigner: "לקוח בלי קמפיינר",
  missing_phone: "חסר טלפון לאיש צוות",
  budget_change: "שינוי תקציב חריג",
};

/** Narrows an unknown value to a finding kind. */
export function isFindingKind(value: unknown): value is FindingKind {
  return FINDING_KINDS.some((kind) => kind === value);
}

/** Narrows an unknown value to a finding severity. */
export function isFindingSeverity(value: unknown): value is FindingSeverity {
  return FINDING_SEVERITIES.some((severity) => severity === value);
}
