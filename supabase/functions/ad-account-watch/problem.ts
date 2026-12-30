/** What stops an ad account, as a key stored on its row and as text. */
import { accountStatusLabel } from "../_shared/meta-ads/account-status-label.ts";

/** `status:<account_status>[:<disable_reason>]`, or one of two account-wide stops. */
export type Problem = `status:${string}` | "billing_ads" | "spend_cap";

/** In its grace period the account still runs: a payment failed, nothing stopped yet. */
const GRACE_STATUS = 9;
/** Stops that Meta decided, not a payment to settle. */
const REVIEW_STATUSES = [2, 7, 100, 101];

/** Graph disable_reason, where it says more than the status. */
const DISABLE_REASONS: Record<number, string> = {
  1: "הפרת מדיניות מודעות",
  2: "בדיקת קניין רוחני",
  3: "סיכון בתשלום",
  5: "בדיקת מודעות",
  6: "הפרת מדיניות של העסק",
  7: "סגירה לצמיתות",
  9: "חשבון שלא היה בשימוש",
  11: "הפרת מדיניות של מנהל העסקים",
  12: "מצג מטעה",
  15: "חשד לפריצה לחשבון",
};

/**
 * The problem of one read, null when the account runs, undefined when the read
 * is not enough to tell. `billingAds` matters only for an active account.
 */
export function problemOf(
  account: Record<string, unknown> | null,
  billingAds: Record<string, unknown> | null,
): Problem | null | undefined {
  const status = Number(account?.account_status);
  if (!account || !Number.isInteger(status)) {
    return undefined;
  }
  if (status !== 1) {
    const reason = Number(account.disable_reason);
    return reason > 0 ? `status:${status}:${reason}` : `status:${status}`;
  }
  const cap = Number(account.spend_cap);
  if (cap > 0 && Number(account.amount_spent) >= cap) {
    return "spend_cap";
  }
  if (!Array.isArray(billingAds?.data)) {
    return undefined;
  }
  return billingAds.data.length ? "billing_ads" : null;
}

/** Whether ads stopped, as opposed to a warning before they do. */
export function isStopped(problem: string): boolean {
  return statusOf(problem) !== GRACE_STATUS;
}

/** The problem in words. */
export function problemLabel(problem: string): string {
  if (problem === "spend_cap") {
    return "החשבון הגיע לתקרת ההוצאה שהוגדרה בו, והמודעות נעצרו";
  }
  if (problem === "billing_ads") {
    return "יש מודעות שמחכות לפרטי תשלום ולא עולות";
  }
  const reason = DISABLE_REASONS[Number(problem.split(":")[2])];
  const label = accountStatusLabel(statusOf(problem));
  return reason ? `${label} (${reason})` : label;
}

/** What to do about it. */
export function problemAction(problem: string): string {
  if (problem === "spend_cap") {
    return "להעלות או לאפס את תקרת ההוצאה";
  }
  return REVIEW_STATUSES.includes(statusOf(problem))
    ? "לבדוק במטא את הסיבה, ולבקש בדיקה חוזרת אם אפשר"
    : "להסדיר את התשלום או לעדכן אמצעי תשלום";
}

function statusOf(problem: string): number {
  return Number(problem.split(":")[1]);
}
