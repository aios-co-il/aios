import { parseRequestRange } from "../_shared/share-links/request-range.ts";
import { getDateRange } from "./date-range.ts";
import { type ShareDb, corsHeaders, jsonResponse } from "./http.ts";
import { saveManualRoi } from "./manual-roi.ts";
import { serveSeoShare } from "./seo/seo-share.ts";
import { findActiveShare, loadAgencyName, loadFields } from "./share.ts";
import { serveTableShare } from "./table-share.ts";

/**
 * The public share handler: CORS preflight, manual ROI save, or the share's
 * data. `createDb` runs only once a request has passed its input checks.
 */
export function createHandler(
  createDb: () => ShareDb,
): (req: Request) => Promise<Response> {
  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    if (req.method === "POST") {
      return await saveManualRoi(req, createDb);
    }
    try {
      return await serveShare(new URL(req.url), createDb);
    } catch (err) {
      console.error("Error in public-table:", err);
      return jsonResponse({ error: "Internal server error" }, 500);
    }
  };
}

/**
 * GET ?token=…: the shared table's data. Ahrefs tables return the SEO
 * dashboard payload (`seo_part` = core | gsc | full, `live_gsc=1` reads
 * GSC live); every other table returns its records in the date window.
 */
async function serveShare(
  url: URL,
  createDb: () => ShareDb,
): Promise<Response> {
  const shareToken = url.searchParams.get("token");
  if (!shareToken) {
    return jsonResponse({ error: "Missing token" }, 400);
  }

  const supabase = createDb();
  const share = await findActiveShare(supabase, shareToken);
  if (!share) {
    return jsonResponse({ error: "Invalid or inactive share link" }, 404);
  }
  const table = share.crm_tables;
  if (!table) {
    return jsonResponse({ error: "Table not found" }, 404);
  }

  // A preset, or a custom window checked as public-dashboard checks it.
  // Read after the token check, so a bad link never learns about dates.
  const requestRange = parseRequestRange(url.searchParams, getDateRange);
  if (!requestRange.ok) {
    console.warn(
      "[public-table] rejected date range:",
      requestRange.error,
      url.searchParams.get("custom_start"),
      url.searchParams.get("custom_end"),
    );
    return jsonResponse({ error: "Invalid date range" }, 400);
  }

  const agencyName = await loadAgencyName(supabase, table.client_id);
  const fields = await loadFields(supabase, table.id);

  if (table.integration_type === "ahrefs") {
    return await serveSeoShare(supabase, table, {
      shareToken,
      seoPart: url.searchParams.get("seo_part"),
      liveGsc: url.searchParams.get("live_gsc") === "1",
      agencyName,
      fields,
    });
  }
  return await serveTableShare(
    supabase,
    table,
    requestRange.window,
    agencyName,
    fields,
  );
}
