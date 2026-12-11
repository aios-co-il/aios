import { type AdsAccount, DETAIL_QUERY, searchAds } from "./ads-search.ts";
import { parseGoogleAdsJsonResponse } from "./parse-response.ts";

/**
 * Reads each account that failed directly through the first manager that
 * can, adding it to `accounts`; one no manager can read is listed by id.
 */
export async function resolveThroughManagers(
  accessToken: string | null | undefined,
  failedIds: Array<string>,
  mccIds: Array<string>,
  accounts: Array<AdsAccount>,
): Promise<void> {
  for (const customerId of failedIds) {
    const account = await firstManagerRead(accessToken, customerId, mccIds);
    accounts.push(
      account ?? {
        id: customerId,
        name: `Account ${customerId}`,
        currency: "ILS",
        manager: false,
      },
    );
  }
}

/** The account as the first manager that can read it sees it, or null. */
async function firstManagerRead(
  accessToken: string | null | undefined,
  customerId: string,
  mccIds: Array<string>,
): Promise<AdsAccount | null> {
  for (const mccId of mccIds) {
    try {
      const detailResponse = await searchAds(
        accessToken,
        customerId,
        mccId,
        DETAIL_QUERY,
      );
      const detailResult = await parseGoogleAdsJsonResponse(
        detailResponse,
        `load details for account ${customerId} via MCC ${mccId}`,
      );
      if (detailResult.success) {
        const customer = detailResult.data?.results?.[0]?.customer;
        return {
          id: customerId,
          name: customer?.descriptiveName || `Account ${customerId}`,
          currency: customer?.currencyCode || "ILS",
          manager: Boolean(customer?.manager),
          manager_id: mccId,
        };
      }
    } catch {
      // Try the next manager account; fall back to the customer ID if none succeeds.
    }
  }
  return null;
}
