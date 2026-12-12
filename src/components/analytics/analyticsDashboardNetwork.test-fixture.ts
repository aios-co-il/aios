import type { AnalyticsWorld } from "./analyticsDashboardWorld.test-fixture";

/** A JSON response as PostgREST sends it. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Rows the PostgREST table read gets back in this world. */
function rowsFor(url: URL, tables: AnalyticsWorld["tables"]): unknown {
  const table = url.pathname.split("/").pop();
  if (table === "site_sessions") {
    const select = url.searchParams.get("select") ?? "";
    return select.includes("started_at") ? tables.sessions : tables.comparison;
  }
  if (table === "site_pageviews") {
    return tables.pageviews;
  }
  if (table === "site_events") {
    return tables.events;
  }
  return [];
}

/** A fetch that answers Supabase REST from the world and logs each call. */
export function worldFetch(
  tables: AnalyticsWorld["tables"],
  calls: Array<string>,
): typeof fetch {
  return async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    calls.push(`${init?.method ?? "GET"} ${url.pathname}?${url.search}`);
    if (url.pathname.endsWith("/site_tracking_configs")) {
      const single = headers
        .get("Accept")
        ?.includes("application/vnd.pgrst.object+json");
      if (!single) {
        return json(tables.trackingConfig ? [tables.trackingConfig] : []);
      }
      return tables.trackingConfig
        ? json(tables.trackingConfig)
        : json(
            { code: "PGRST116", message: "no rows", details: null, hint: null },
            406,
          );
    }
    return json(rowsFor(url, tables));
  };
}
