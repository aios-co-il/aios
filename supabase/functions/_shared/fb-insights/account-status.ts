/** Meta's account_status codes. */
const ACCOUNT_STATUSES: Record<number, string> = {
  1: "active",
  2: "disabled",
  3: "unsettled",
  7: "pending_risk_review",
  9: "pending_settlement",
  101: "closed",
};

/**
 * Meta's ad account disable_reason codes, as shown to users
 * (developers.facebook.com, Marketing API reference, Ad Account).
 */
const DISABLE_REASONS: Record<number, string> = {
  1: "הפרת מדיניות הפרסום של מטא",
  2: "בדיקת קניין רוחני",
  3: "סיכון בתשלום",
  4: "חשבון ללא פרופיל אישי שנסגר",
  5: "בדיקת מודעות של מטא",
  6: "בדיקת תקינות העסק",
  7: "סגירה לצמיתות",
  8: "חשבון משווק שאינו בשימוש",
  9: "חשבון שאינו בשימוש",
  10: "חשבון מודעות מאגד",
  11: "הפרת מדיניות של מנהל העסקים",
  12: "חשבון עם פרטים מטעים",
  13: "ביטול שיתוף של ישות משפטית",
  14: "בדיקת שיחות מהמודעות",
  15: "חשבון שנפרץ",
};

/** The ad account's status name and readable disable reason. */
export type AccountStatus = {
  status: string;
  disableReason: string | null;
};

/** Graph's answer for one ad account; an error answer has only `error`. */
type AccountAnswer = {
  account_status?: number;
  disable_reason?: number;
  error?: { message?: string };
};

/** The ad account's status ("active" when Meta gives none). */
export async function fetchAccountStatus(
  adAccountId: string,
  accessToken: string,
): Promise<AccountStatus> {
  const accountUrl = `https://graph.facebook.com/v21.0/${adAccountId}?fields=account_status,disable_reason,name&access_token=${accessToken}`;
  const accountResponse = await fetch(accountUrl);
  const accountData: AccountAnswer = await accountResponse.json();
  if (accountData.error) {
    console.error(
      `[fb-insights] account status read failed for ${adAccountId}:`,
      accountData.error.message,
    );
  }
  if (!accountData.account_status) {
    return { status: "active", disableReason: null };
  }
  return {
    status:
      ACCOUNT_STATUSES[accountData.account_status] ||
      `unknown_${accountData.account_status}`,
    disableReason: disableReasonLabel(accountData.disable_reason),
  };
}

/** The readable reason Meta disabled an account, or null when it gives none (0). */
function disableReasonLabel(code: number | undefined): string | null {
  if (!code) {
    return null;
  }
  return DISABLE_REASONS[code] ?? `קוד ${code} של מטא`;
}
