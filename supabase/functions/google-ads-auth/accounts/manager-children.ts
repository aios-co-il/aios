import { type AdsAccount, CHILD_QUERY, searchAds } from "./ads-search.ts";
import {
  type AdsCustomer,
  parseGoogleAdsJsonResponse,
} from "./parse-response.ts";

/**
 * Adds each manager's enabled client accounts to `accounts`; one already
 * listed only gains the manager id when it has none.
 */
export async function addManagerChildren(
  accessToken: string | null | undefined,
  mccIds: Array<string>,
  accounts: Array<AdsAccount>,
): Promise<void> {
  const existingIds = new Set(accounts.map((account) => account.id));
  for (const mccId of mccIds) {
    try {
      const children = await managerChildren(accessToken, mccId);
      for (const client of children) {
        addChild(client, mccId, accounts, existingIds);
      }
    } catch (err) {
      console.warn(`Failed to fetch children for MCC ${mccId}:`, err);
    }
  }
}

/** The client accounts the manager's search returned (none when it failed). */
async function managerChildren(
  accessToken: string | null | undefined,
  mccId: string,
): Promise<Array<AdsCustomer | undefined>> {
  const childResponse = await searchAds(accessToken, mccId, mccId, CHILD_QUERY);
  const childResult = await parseGoogleAdsJsonResponse(
    childResponse,
    `load child accounts for MCC ${mccId}`,
  );
  if (!childResult.success || !childResult.data?.results) {
    return [];
  }
  return childResult.data.results.map((row) => row.customerClient);
}

/** Adds one client account, or tags the listed one with its manager. */
function addChild(
  client: AdsCustomer | undefined,
  mccId: string,
  accounts: Array<AdsAccount>,
  existingIds: Set<string>,
): void {
  if (!client?.id) {
    return;
  }
  const childId = String(client.id);
  if (existingIds.has(childId)) {
    const existing = accounts.find((account) => account.id === childId);
    if (existing && !existing.manager_id) {
      existing.manager_id = mccId;
    }
    return;
  }
  existingIds.add(childId);
  accounts.push({
    id: childId,
    name: client.descriptiveName || `Account ${childId}`,
    currency: client.currencyCode || "ILS",
    manager: Boolean(client.manager),
    manager_id: mccId,
  });
}
