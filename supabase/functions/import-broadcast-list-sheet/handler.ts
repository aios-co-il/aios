// import-broadcast-list-sheet: imports or syncs contacts from a Google Sheet
// into a broadcast list (mirrors import-leads-from-sheets). Two modes:
//   fetchHeadersOnly=true → headers + preview rows for the column-mapping UI
//   otherwise             → import rows using fieldMap { "<header>": "name|phone|email" }
// Callable by an authenticated user (frontend) or by service role (sync cron).
import { resolveCallerTenant } from "./caller.ts";
import { corsHeaders, json } from "./http.ts";
import { writeListMembers } from "./list-write.ts";
import { mappedColumns, membersFromRows } from "./members.ts";
import { extractSheetId, fetchSheetRows, previewResponse } from "./sheet.ts";

/** Handles one request: preflight, then a preview or an import. */
export async function handleImportBroadcastListSheet(
  req: Request,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    return await importSheet(req);
  } catch (e) {
    console.error("[import-broadcast-list-sheet]", e);
    return json({ error: "Internal error" }, 500);
  }
}

/** Checks config and caller, reads the sheet, then previews or imports it. */
async function importSheet(req: Request): Promise<Response> {
  const googleApiKey = Deno.env.get("GOOGLE_API_KEY");
  if (!googleApiKey) {
    return json(
      {
        error: "google_not_configured",
        details: "GOOGLE_API_KEY secret missing",
      },
      400,
    );
  }
  const body = await req.json();
  const { listId, sheetId: rawSheet, range, fieldMap, fetchHeadersOnly } = body;

  const caller = await resolveCallerTenant(req, body.tenantId);
  if (caller instanceof Response) {
    return caller;
  }
  if (!caller.tenantId) {
    return json({ error: "missing_tenant" }, 400);
  }
  const sheetId = extractSheetId(rawSheet);
  if (!sheetId) {
    return json({ error: "missing_sheet" }, 400);
  }

  const sheetRange = range || "A:Z";
  const rows = await fetchSheetRows(sheetId, sheetRange, googleApiKey);
  if (rows instanceof Response) {
    return rows;
  }
  const headers = rows[0].map((h) => String(h).trim());
  if (fetchHeadersOnly) {
    return previewResponse(headers, rows);
  }

  if (!listId) {
    return json({ error: "missing_listId" }, 400);
  }
  const map: Record<string, string> = fieldMap || {};
  const idx = mappedColumns(headers, map);
  if (idx.phone === undefined && idx.email === undefined) {
    return json({ error: "no_phone_or_email_mapped" }, 400);
  }
  const members = membersFromRows(headers, map, idx, rows);
  const written = await writeListMembers(caller.tenantId, listId, members, {
    sheetId,
    range: sheetRange,
    fieldMap: map,
  });
  if (!written) {
    return json({ error: "list_not_found" }, 404);
  }
  return json({ success: true, parsed: members.length, ...written }, 200);
}
