// The recording fake network for handler.characterization.test.ts: Supabase
// REST answers come from the world's rows (eq/in/is filters applied), auth
// from its users and Graph from its GraphWorld; every call is logged.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { EcommerceWorld } from "./characterization-world.test-fixture.ts";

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
  if (!(column in row)) {
    return true;
  }
  const value = row[column];
  if (expr.startsWith("eq.")) {
    return String(value) === expr.slice(3);
  }
  if (expr.startsWith("in.")) {
    return expr.slice(4, -1).split(",").includes(String(value));
  }
  if (expr.startsWith("is.")) {
    return (value ?? null) === null ? expr === "is.null" : expr !== "is.null";
  }
  return true;
}

/** The canned answer to one REST request. */
function rest(w: EcommerceWorld, u: URL, method: string, single: boolean) {
  const table = u.pathname.replace("/rest/v1/", "");
  if (w.fail.includes(`${method} ${table}`)) {
    return j({ message: `boom ${method} ${table}`, code: "XX000" }, 400);
  }
  if (table.startsWith("rpc/")) {
    return j(
      table === "rpc/tenant_can_use_integration"
        ? u.search.length % 2 === 0
        : null,
    );
  }
  if (method !== "GET") {
    return new Response(null, { status: method === "POST" ? 201 : 204 });
  }
  let rows = (w.tables[table] || []).filter((row) =>
    [...u.searchParams].every(
      ([k, v]) =>
        ["select", "order", "limit", "offset"].includes(k) || passes(row, k, v),
    ),
  );
  const limit = u.searchParams.get("limit");
  if (limit) {
    rows = rows.slice(0, Number(limit));
  }
  if (single) {
    return rows[0]
      ? j(rows[0])
      : j({ code: "PGRST116", message: "no rows" }, 406);
  }
  return j(rows);
}

/** One Graph page: half the rows with a next link, or the rest. */
function page(w: EcommerceWorld, u: URL, rows: Array<unknown>): Response {
  if (!w.graph.paged) {
    return j({ data: rows });
  }
  const half = Math.ceil(rows.length / 2);
  if (u.searchParams.get("after") === "p2") {
    return j({ data: rows.slice(half) });
  }
  const next = new URL(u.href);
  next.searchParams.set("after", "p2");
  return j({ data: rows.slice(0, half), paging: { next: next.href } });
}

/** The Graph API answer for `u`. */
function graph(w: EcommerceWorld, u: URL): Response {
  const edge = u.pathname.split("/").pop();
  if (edge === "campaigns") {
    return j(w.graph.campaigns);
  }
  if (edge === "adsets") {
    return page(w, u, w.graph.adsets);
  }
  if (edge === "insights") {
    const level = u.searchParams.get("level") || "account";
    if (w.graph.failLevels.includes(level)) {
      return j({ error: { message: `level ${level} failed`, code: 1 } }, 400);
    }
    return page(w, u, w.graph.insights[level] || []);
  }
  return j({ data: [] });
}

/** A fetch that answers from `world()` and appends every call to `log`. */
export function recordingFetch(
  world: () => EcommerceWorld,
  log: Array<unknown>,
): typeof fetch {
  return (async (input: any, init: any = {}) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method = init.method || input.method || "GET";
    const hdr = new Headers(init.headers || input.headers);
    const u = new URL(url);
    log.push({
      method,
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body: init.body == null ? null : String(init.body),
      prefer: hdr.get("prefer"),
      authorization: hdr.get("authorization"),
    });
    const w = world();
    if (u.host === "graph.facebook.com") {
      return graph(w, u);
    }
    if (u.pathname === "/auth/v1/user") {
      const id =
        w.users[(hdr.get("authorization") || "").replace(/^Bearer\s+/i, "")];
      return id
        ? j({ id, aud: "authenticated", role: "authenticated" })
        : j({ code: 401, error_code: "bad_jwt", msg: "invalid JWT" }, 401);
    }
    return rest(
      w,
      u,
      method,
      (hdr.get("accept") || "").includes("vnd.pgrst.object"),
    );
  }) as typeof fetch;
}
