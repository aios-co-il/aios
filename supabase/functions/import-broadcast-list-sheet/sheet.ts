// Reading a link-viewable Google Sheet with GOOGLE_API_KEY, and the preview the
// column-mapping screen shows before an import.
import { json } from "./http.ts";

/** The sheet id of a bare id or a full Google Sheets URL. */
export function extractSheetId(input: string): string {
  const m = String(input || "").match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : String(input || "").trim();
}

/** The sheet's rows (header row first), or a 400 when Google refuses or it's empty. */
export async function fetchSheetRows(
  sheetId: string,
  sheetRange: string,
  googleApiKey: string,
): Promise<Array<Array<unknown>> | Response> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${encodeURIComponent(sheetRange)}?key=${googleApiKey}`;
  const res = await fetch(url);
  if (!res.ok) {
    const t = await res.text();
    return json(
      {
        error: "sheet_fetch_failed",
        status: res.status,
        details: t.slice(0, 300),
      },
      400,
    );
  }
  const sheet = await res.json();
  const rows: Array<Array<unknown>> = sheet.values || [];
  if (rows.length < 1) {
    return json({ error: "empty_sheet" }, 400);
  }
  return rows;
}

/** The headers, the first five rows and a mapping guessed from header names (he/en). */
export function previewResponse(
  headers: Array<string>,
  rows: Array<Array<unknown>>,
): Response {
  const previewRows = rows
    .slice(1, 6)
    .map((r) => r.map((c) => String(c ?? "").trim()));
  const guess: Record<string, string> = {};
  headers.forEach((h) => {
    const l = h.toLowerCase();
    if (/(שם|name|איש קשר|contact)/.test(l)) {
      guess[h] = "name";
    } else if (/(טלפון|נייד|phone|mobile|whatsapp)/.test(l)) {
      guess[h] = "phone";
    } else if (/(מייל|אימייל|email|mail)/.test(l)) {
      guess[h] = "email";
    }
  });
  return json({ headers, previewRows, suggestedMap: guess }, 200);
}
