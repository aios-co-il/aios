// The recording fake network for handler.characterization.test.ts: Supabase
// REST answers come from the world's rows (eq/in filters applied) and Graph
// from its campaign answers; every call is logged.
import type { AnalyzeWorld } from "./characterization-world.test-fixture.ts";

type Row = Record<string, unknown>;

/** A JSON response. */
function j(v: unknown, s = 200): Response {
  return new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
}

/** Whether `row` passes one PostgREST filter on a column it has. */
function passes(row: Row, column: string, expr: string): boolean {
  const value = row[column];
  if (expr.startsWith("eq.")) {
    return String(value) === expr.slice(3);
  }
  if (expr.startsWith("in.")) {
    return expr.slice(4, -1).split(",").includes(String(value));
  }
  return true;
}

/** The canned answer to one REST read. */
function rest(w: AnalyzeWorld, u: URL, single: boolean): Response {
  if (w.restFails) {
    return j({ message: "rest down", code: "XX000" }, 500);
  }
  const table = u.pathname.replace("/rest/v1/", "");
  let rows = (w.tables[table] || []).filter((row) =>
    [...u.searchParams].every(
      ([k, v]) => ["select", "order", "limit"].includes(k) || passes(row, k, v),
    ),
  );
  const limit = u.searchParams.get("limit");
  if (limit) {
    rows = rows.slice(0, Number(limit));
  }
  if (single) {
    return rows[0] ? j(rows[0]) : j({ code: "PGRST116", message: "none" }, 406);
  }
  return j(rows);
}

/** The canned Graph answer for one URL. */
function graphAnswer(w: AnalyzeWorld, u: URL): Response {
  const g = w.graph;
  if (u.pathname.endsWith("/c1")) {
    return j(
      g.metaError ? { error: { message: "bad token", code: 190 } } : g.meta,
    );
  }
  if (u.pathname.endsWith("/ads")) {
    return g.adsBroken
      ? new Response("<html>", { status: 502 })
      : j({ data: g.ads });
  }
  if (u.searchParams.get("level") === "ad") {
    return j({ data: g.adInsights });
  }
  const preset = u.searchParams.get("date_preset") as
    "today" | "last_7d" | "last_30d";
  const row = g[preset];
  return j({ data: row ? [row] : [] });
}

/** A fetch that answers from the world and logs each call. */
export function worldFetch(
  w: AnalyzeWorld,
  calls: Array<string>,
): typeof fetch {
  return (input, init) => {
    const u = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(
      input instanceof Request ? input.headers : init?.headers,
    );
    const method =
      (input instanceof Request ? input.method : init?.method) ?? "GET";
    calls.push(`${method} ${u.host}${u.pathname}?${u.searchParams}`);
    if (u.host === "graph.facebook.com") {
      return Promise.resolve(graphAnswer(w, u));
    }
    const single = (headers.get("accept") || "").includes("vnd.pgrst.object");
    return Promise.resolve(rest(w, u, single));
  };
}
