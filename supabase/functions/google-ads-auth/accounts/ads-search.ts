import { googleConfig } from "../context.ts";

const ADS_API = "https://googleads.googleapis.com/v23";

/** One Google Ads account as the app lists it. */
export type AdsAccount = {
  id: string;
  name: string;
  currency: string;
  manager: boolean;
  manager_id?: string;
};

/** The account's own name, currency and manager flag. */
export const DETAIL_QUERY = `
    SELECT
      customer.id,
      customer.descriptive_name,
      customer.currency_code,
      customer.manager
    FROM customer
    LIMIT 1
  `;

/** A manager account's enabled client accounts. */
export const CHILD_QUERY = `
    SELECT
      customer_client.id,
      customer_client.descriptive_name,
      customer_client.currency_code,
      customer_client.manager,
      customer_client.status
    FROM customer_client
    WHERE customer_client.status = 'ENABLED'
      AND customer_client.manager = false
  `;

/** The accounts the token can reach directly. */
export async function listAccessibleCustomers(
  accessToken: string | null | undefined,
): Promise<Response> {
  return await fetch(`${ADS_API}/customers:listAccessibleCustomers`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "developer-token": googleConfig().developerToken,
    },
  });
}

/** Runs a GAQL query on `customerId`, signed in as `loginCustomerId`. */
export async function searchAds(
  accessToken: string | null | undefined,
  customerId: string,
  loginCustomerId: string,
  query: string,
): Promise<Response> {
  return await fetch(`${ADS_API}/customers/${customerId}/googleAds:search`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "developer-token": googleConfig().developerToken,
      "Content-Type": "application/json",
      "login-customer-id": loginCustomerId,
    },
    body: JSON.stringify({ query }),
  });
}
