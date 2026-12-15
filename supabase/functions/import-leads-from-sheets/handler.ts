/**
 * import-leads-from-sheets: reads a Google Sheet and imports its rows as the
 * caller's tenant's leads, or with fetchHeadersOnly answers the headers and a
 * five-row preview for the column-mapping screen.
 */
import { resolveCaller } from "./caller.ts";
import { buildHeaderMapping } from "./header-mapping.ts";
import { importRows } from "./import-rows.ts";
import { corsHeaders, respond } from "./respond.ts";
import { fetchSheetRows } from "./sheet.ts";

/** The function's request handler. */
export async function handleImportLeads(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const {
      sheetId,
      range,
      tenantId: requestTenantId,
      agencyId,
      addNotesAsUpdates = true,
      fetchHeadersOnly = false,
      fieldMap,
    } = await req.json();
    if (!sheetId) {
      return respond({ error: "Sheet ID is required" }, 400);
    }
    const caller = await resolveCaller(req, requestTenantId);
    if (caller instanceof Response) {
      return caller;
    }
    const rows = await fetchSheetRows(sheetId, range, caller.googleApiKey);
    if (rows instanceof Response) {
      return rows;
    }
    if (rows.length < 2) {
      return respond(
        { error: "Sheet has no data rows (only header or empty)" },
        400,
      );
    }
    const headers = rows[0].map((h) => String(h).trim());
    if (fetchHeadersOnly) {
      const previewRows = rows
        .slice(1, 6)
        .map((row) => row.map((cell) => String(cell || "").trim()));
      return respond({ headers, previewRows });
    }
    const headerMapping = buildHeaderMapping(headers, fieldMap);
    const counts = await importRows(caller, rows, headerMapping, {
      agencyId,
      addNotesAsUpdates,
    });
    return respond({
      success: true,
      imported: counts.imported,
      updated: counts.updated,
      updatesAdded: counts.updatesAdded,
      errors: counts.errors.length > 0 ? counts.errors : undefined,
    });
  } catch (error) {
    console.error("Import error:", error);
    return respond({ error: (error as { message?: string }).message }, 500);
  }
}
