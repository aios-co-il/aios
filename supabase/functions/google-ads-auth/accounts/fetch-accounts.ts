import type { AdsIntegration } from "../context.ts";
import { type AdsAccount, listAccessibleCustomers } from "./ads-search.ts";
import { loadDirectAccounts } from "./direct-accounts.ts";
import { addManagerChildren } from "./manager-children.ts";
import { resolveThroughManagers } from "./manager-fallback.ts";
import { parseGoogleAdsJsonResponse } from "./parse-response.ts";

/**
 * Every account one connection reaches: its accessible accounts, those it
 * can read only through one of its manager (MCC) accounts, and the managers'
 * enabled client accounts.
 */
export async function fetchAccountsForIntegration(
  integration: AdsIntegration,
): Promise<Array<AdsAccount>> {
  const accessToken = integration.api_key;
  const response = await listAccessibleCustomers(accessToken);
  const accessibleCustomersResult = await parseGoogleAdsJsonResponse(
    response,
    `load accessible Google Ads accounts for integration ${integration.id}`,
  );
  if (!accessibleCustomersResult.success) {
    return [];
  }

  const resourceNames = accessibleCustomersResult.data?.resourceNames || [];
  const { accounts, mccIds, failedIds } = await loadDirectAccounts(
    accessToken,
    resourceNames,
  );
  await resolveThroughManagers(accessToken, failedIds, mccIds, accounts);
  await addManagerChildren(accessToken, mccIds, accounts);
  return accounts;
}
