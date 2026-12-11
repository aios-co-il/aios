/** Meta's account_status codes. */
const ACCOUNT_STATUSES: Record<number, string> = {
  1: "active",
  2: "disabled",
  3: "unsettled",
  7: "pending_risk_review",
  9: "pending_settlement",
  101: "closed",
};

/** The ad account's status name and disable reason. */
export type AccountStatus = {
  status: string;
  disableReason: string | null;
};

/** The Graph account id with its act_ prefix (rows may hold the bare number). */
export function adAccountIdOf(raw: unknown): string | null {
  if (!raw) {
    return null;
  }
  return String(raw).startsWith("act_") ? (raw as string) : `act_${raw}`;
}

/** The ad account's status ("active" when Meta gives none). */
export async function fetchAccountStatus(
  adAccountId: string,
  accessToken: string,
): Promise<AccountStatus> {
  const accountUrl = `https://graph.facebook.com/v21.0/${adAccountId}?fields=account_status,disable_reason,name&access_token=${accessToken}`;
  const accountResponse = await fetch(accountUrl);
  const accountData = await accountResponse.json();
  if (!accountData.account_status) {
    return { status: "active", disableReason: null };
  }
  return {
    status:
      ACCOUNT_STATUSES[accountData.account_status] ||
      `unknown_${accountData.account_status}`,
    disableReason: accountData.disable_reason || null,
  };
}
