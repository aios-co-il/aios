import { z } from "npm:zod@3.25.76";
import { gaqlBatch } from "./row.ts";
import { type AdsSession, adsFetch } from "../connection/session.ts";
import { googleConfig } from "../context.ts";
import { detectGoogleAdsError } from "../google-ads-errors.ts";
import type { GaqlBatch } from "./parse.ts";

/** The account being read, signed in as `loginCustomerId` (settled by the campaign query). */
export type AdsApi = {
  session: AdsSession;
  customerId: string;
  loginCustomerId: string;
};

/** POSTs a GAQL query to the account's searchStream, signed in as `loginCustomerId`. */
export async function postSearchStream(
  api: AdsApi,
  query: string,
  loginCustomerId: string = api.loginCustomerId,
): Promise<Response> {
  return await adsFetch(
    api.session,
    `https://googleads.googleapis.com/v23/customers/${api.customerId}/googleAds:searchStream`,
    {
      method: "POST",
      headers: {
        "developer-token": googleConfig().developerToken,
        "login-customer-id": loginCustomerId,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    },
  );
}

/** Answer batches of a searchStream body; a single object with results counts as one. */
export function asBatches(data: unknown): Array<GaqlBatch> {
  if (Array.isArray(data)) {
    return z.array(gaqlBatch).parse(data);
  }
  const record = gaqlBatch.nullish().parse(data);
  return record?.results ? [record] : [];
}

/** Runs a GAQL query and returns its batches; a Google error throws. */
export async function runGaqlSearch(
  api: AdsApi,
  query: string,
): Promise<Array<GaqlBatch>> {
  const response = await postSearchStream(api, query);
  const rawText = await response.text();
  let data: unknown = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    data = null;
  }
  const err = detectGoogleAdsError(data);
  if (err) {
    throw err;
  }
  return asBatches(data);
}
