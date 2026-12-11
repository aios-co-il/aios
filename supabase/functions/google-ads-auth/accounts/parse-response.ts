/** A customer or customer_client row of a Google Ads search. */
export type AdsCustomer = {
  id?: string | number;
  descriptiveName?: string;
  currencyCode?: string;
  manager?: boolean;
};

/** The parts of Google Ads API answers this function reads. */
export type AdsApiData = {
  resourceNames?: Array<unknown>;
  results?: Array<{ customer?: AdsCustomer; customerClient?: AdsCustomer }>;
  error?: { message?: string };
};

export type AdsApiResult =
  { success: true; data: AdsApiData } | { success: false; error: string };

/** Reads a Google Ads API response, logging its start and any error. */
export async function parseGoogleAdsJsonResponse(
  response: Response,
  context: string,
): Promise<AdsApiResult> {
  const responseText = await response.text();

  console.log(
    `Google Ads ${context} - Status: ${response.status}, Content-Type: ${response.headers.get("content-type")}, Body (first 500): ${responseText.substring(0, 500)}`,
  );

  try {
    const data: AdsApiData = JSON.parse(responseText);

    if (!response.ok || data?.error) {
      const errMsg =
        data?.error?.message ||
        `Google Ads request failed (status ${response.status}).`;
      console.error(`Google Ads error for ${context}: ${errMsg}`);
      return { success: false, error: errMsg };
    }

    return { success: true, data };
  } catch {
    console.error(
      `Google Ads returned non-JSON response while trying to ${context}:`,
      responseText.substring(0, 500),
    );

    return {
      success: false,
      error: `Google Ads returned an invalid response (status ${response.status}) while trying to ${context}. Response: ${responseText.substring(0, 200)}`,
    };
  }
}
