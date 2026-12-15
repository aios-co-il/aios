/** Reads a sheet's cells through the Google Sheets API. */
import { respond } from "./respond.ts";

/** The sheet's rows (first one the headers), or the answer for a failed read. */
export async function fetchSheetRows(
  sheetId: string,
  range: string | undefined,
  googleApiKey: string,
): Promise<Array<Array<unknown>> | Response> {
  const sheetRange = range || "Sheet1!A:Z";
  const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${sheetRange}?key=${googleApiKey}`;
  const sheetsResponse = await fetch(sheetsUrl);
  if (!sheetsResponse.ok) {
    const errorText = await sheetsResponse.text();
    console.error("Google Sheets API error:", errorText);
    return respond(
      { error: `Failed to fetch sheet data: ${sheetsResponse.status}` },
      400,
    );
  }
  const sheetsData = await sheetsResponse.json();
  return sheetsData.values || [];
}
