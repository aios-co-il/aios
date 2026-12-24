/** What Meta answers for an ad account's status fields. */
type MetaAccount = { account_status?: number; disable_reason?: unknown };

/** Meta's account_status codes. */
const STATUS_NAMES: Record<number, string> = {
  1: "active",
  2: "disabled",
  3: "unsettled",
  7: "pending_risk_review",
  9: "pending_settlement",
  101: "closed",
};

/** The account's status by name, and why Meta disabled it; active when Meta names no status. */
export function accountStatusOf(account: MetaAccount) {
  if (!account.account_status) {
    return { accountStatus: "active", accountDisableReason: null };
  }
  return {
    accountStatus:
      STATUS_NAMES[account.account_status] ||
      `unknown_${account.account_status}`,
    accountDisableReason: account.disable_reason || null,
  };
}
