import { type AdsAccount, DETAIL_QUERY, searchAds } from "./ads-search.ts";
import { parseGoogleAdsJsonResponse } from "./parse-response.ts";

/** What reading each accessible account directly found. */
export type DirectAccounts = {
  accounts: Array<AdsAccount>;
  mccIds: Array<string>;
  failedIds: Array<string>;
};

/** Reads each accessible account signed in as itself; failures are retried through a manager. */
export async function loadDirectAccounts(
  accessToken: string | null | undefined,
  resourceNames: Array<unknown>,
): Promise<DirectAccounts> {
  const found: DirectAccounts = { accounts: [], mccIds: [], failedIds: [] };
  for (const resourceName of resourceNames) {
    const customerId =
      typeof resourceName === "string" ? resourceName.split("/")[1] : null;
    if (!customerId) {
      continue;
    }
    try {
      await loadOneAccount(accessToken, customerId, found);
    } catch (err) {
      console.warn(`Exception for ${customerId}:`, err);
      found.failedIds.push(customerId);
    }
  }
  return found;
}

/** Reads one account's details into `found`. */
async function loadOneAccount(
  accessToken: string | null | undefined,
  customerId: string,
  found: DirectAccounts,
): Promise<void> {
  const detailResponse = await searchAds(
    accessToken,
    customerId,
    customerId,
    DETAIL_QUERY,
  );
  const detailResult = await parseGoogleAdsJsonResponse(
    detailResponse,
    `load details for account ${customerId}`,
  );
  if (!detailResult.success) {
    found.failedIds.push(customerId);
    return;
  }
  const customer = detailResult.data?.results?.[0]?.customer;
  const isManager = Boolean(customer?.manager);
  if (isManager) {
    found.mccIds.push(customerId);
  }
  found.accounts.push({
    id: customerId,
    name: customer?.descriptiveName || `Account ${customerId}`,
    currency: customer?.currencyCode || "ILS",
    manager: isManager,
  });
}
