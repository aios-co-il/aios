import { parseRequestRange } from "../_shared/share-links/request-range.ts";
import { loadDashboardExtras } from "./extras.ts";
import { type DashboardDb, corsHeaders, jsonResponse } from "./http.ts";
import { buildDashboardPayload } from "./payload.ts";
import { fetchDashboardRecords, tablesToRead } from "./records.ts";
import { wooWindowIso } from "./request-range.ts";
import {
  findActiveDashboardShare,
  loadClientTables,
  toPublicTables,
} from "./share.ts";

/**
 * The public dashboard handler. `createDb` runs only once the request has a
 * token.
 */
export function createHandler(
  createDb: () => DashboardDb,
): (req: Request) => Promise<Response> {
  return async function handleRequest(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }
    try {
      return await serveDashboard(new URL(req.url), createDb);
    } catch (err) {
      console.error("Error in public-dashboard:", err);
      return jsonResponse({ error: "Internal server error" }, 500);
    }
  };
}

/**
 * GET ?token=…: the shared dashboard's tables and records in the window,
 * plus its SEO, WooCommerce and call data. `levels=meta` (the ad set and ad
 * tabs) returns only Meta's rows at every level and skips the extras.
 */
async function serveDashboard(
  url: URL,
  createDb: () => DashboardDb,
): Promise<Response> {
  const shareToken = url.searchParams.get("token");
  if (!shareToken) {
    return jsonResponse({ error: "Missing token" }, 400);
  }

  const supabase = createDb();
  const share = await findActiveDashboardShare(supabase, shareToken);
  if (!share) {
    return jsonResponse({ error: "Invalid or inactive share link" }, 404);
  }
  const dashboard = share.crm_dashboards;
  if (!dashboard) {
    return jsonResponse({ error: "Dashboard not found" }, 404);
  }

  // A preset, or the custom window the shared page names to compare with
  // the previous period. Read after the token check, as before.
  const requestRange = parseRequestRange(url.searchParams);
  if (!requestRange.ok) {
    console.warn(
      "[public-dashboard] rejected date range:",
      requestRange.error,
      url.searchParams.get("custom_start"),
      url.searchParams.get("custom_end"),
    );
    return jsonResponse({ error: "Invalid date range" }, 400);
  }
  const metaLevels = url.searchParams.get("levels") === "meta";

  const allTables = await loadClientTables(supabase, dashboard.client_id);
  const allRecords = await fetchDashboardRecords(
    supabase,
    tablesToRead(allTables, metaLevels),
    requestRange.window,
    metaLevels,
  );
  const publicTables = toPublicTables(allTables);
  if (metaLevels) {
    return jsonResponse({ tables: publicTables, records: allRecords });
  }

  const extras = await loadDashboardExtras(
    supabase,
    dashboard,
    allRecords,
    wooWindowIso(requestRange.window),
  );
  return jsonResponse(
    buildDashboardPayload(
      dashboard,
      allTables,
      publicTables,
      allRecords,
      extras,
    ),
  );
}
