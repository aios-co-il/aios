/** The cells of a Google Sheets range, read with the server's API key. */

/** The range's rows; the default range is Sheet1!A:J. */
export async function fetchSheetRows(
  sheetId: string,
  range: unknown,
  googleApiKey: string,
): Promise<Array<Array<string>>> {
  const sheetRange =
    !range || String(range).trim() === "" ? "Sheet1!A:J" : String(range).trim();

  const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${sheetRange}?key=${googleApiKey}`;
  const sheetsResponse = await fetch(sheetsUrl);

  if (!sheetsResponse.ok) {
    const errorText = await sheetsResponse.text();
    console.error("Google Sheets API error:", errorText);
    throw new Error(
      `Failed to fetch from Google Sheets: ${sheetsResponse.statusText}`,
    );
  }

  const sheetsData = await sheetsResponse.json();
  return sheetsData.values as Array<Array<string>>;
}
