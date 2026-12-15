import type { GaReportRow } from "../event-sources.ts";

/** A GA Data API runReport answer. */
export type GaReport = {
  rows?: Array<GaReportRow>;
  error?: { message?: string; status?: string };
};

/** Runs one GA Data API report on the property. */
export async function runReport(
  propertyId: string,
  accessToken: string,
  request: unknown,
): Promise<GaReport> {
  const response = await postReport(propertyId, accessToken, request);
  return await response.json();
}

/** Posts one GA Data API report request; the body is read by the caller. */
export async function postReport(
  propertyId: string,
  accessToken: string,
  request: unknown,
): Promise<Response> {
  return await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    },
  );
}
