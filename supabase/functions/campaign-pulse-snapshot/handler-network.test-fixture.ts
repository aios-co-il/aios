// The recording fake network for handler.characterization.test.ts: Supabase
// REST answers come from the world's rows (eq/in/is/not filters applied),
// other hosts get an empty Graph-style answer, and every call is logged.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { HandlerWorld } from "./handler-world.test-fixture.ts";

type Row = Record<string, unknown>;

/** A JSON response. */
function j(v: unknown, s = 200): Response {
  return new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
}

/** The values of a PostgREST list `(a,b)`. */
function listOf(v: string): Array<string> {
  return v
    .replace(/^\(|\)$/g, "")
    .split(",")
    .filter(Boolean);
}

/** Whether `row` passes one PostgREST filter on a column it has. */
function passes(row: Row, column: string, expr: string): boolean {
  if (!(column in row)) {
    return true;
  }
  const value = row[column];
  const negate = expr.startsWith("not.");
  const e = negate ? expr.slice(4) : expr;
  let ok = true;
  if (e.startsWith("eq.")) {
    ok = String(value) === e.slice(3);
  } else if (e.startsWith("in.")) {
    ok = listOf(e.slice(3)).includes(String(value));
  } else if (e.startsWith("is.")) {
    ok = (value ?? null) === null ? e === "is.null" : e !== "is.null";
  }
  return negate ? !ok : ok;
}

/** The rows of `table` that pass the query's filters, up to its limit. */
function rowsFor(w: HandlerWorld, table: string, u: URL): Array<Row> {
  let rows = (w.tables[table] || []).filter((row) =>
    [...u.searchParams].every(
      ([k, v]) =>
        ["select", "order", "limit", "offset", "on_conflict"].includes(k) ||
        passes(row, k, v),
    ),
  );
  const limit = u.searchParams.get("limit");
  if (limit) {
    rows = rows.slice(0, Number(limit));
  }
  return rows;
}

/** The canned answer to one REST request. */
function rest(w: HandlerWorld, u: URL, method: string, single: boolean) {
  const name = u.pathname.replace("/rest/v1/", "");
  if (w.fail.includes(name)) {
    return j({ message: `boom ${name}`, code: "XX000" }, 400);
  }
  if (name.startsWith("rpc/")) {
    return j(w.rpc[name.slice(4)] ?? null);
  }
  if (method !== "GET") {
    return new Response(null, { status: method === "POST" ? 201 : 204 });
  }
  const rows = rowsFor(w, name, u);
  if (single) {
    return rows[0]
      ? j(rows[0])
      : j({ code: "PGRST116", message: "no rows" }, 406);
  }
  return j(rows);
}

/** A fetch that answers from `world()` and appends every call to `log`. */
export function recordingFetch(
  world: () => HandlerWorld,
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
      range: hdr.get("range"),
    });
    if (u.host !== "db.test") {
      return j({ data: [] });
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    return rest(world(), u, method, single);
  }) as typeof fetch;
}

/** Plain console arguments: an Error becomes its message, no stack. */
export function plain(args: Array<unknown>): Array<unknown> {
  return args.map((a) =>
    a instanceof Error
      ? `Error: ${a.message}`
      : JSON.parse(JSON.stringify(a ?? null)),
  );
}

const RealDate = Date;

/** Pins `new Date()` and `Date.now()` to `ms`; returns the restore. */
export function pinDate(ms: number): () => void {
  class PinnedDate extends RealDate {
    /** No arguments means the pinned time. */
    constructor(...args: Array<any>) {
      if (args.length) {
        super(...(args as [any]));
      } else {
        super(ms);
      }
    }

    /** The pinned time. */
    static override now() {
      return ms;
    }
  }
  (globalThis as any).Date = PinnedDate;
  return () => {
    (globalThis as any).Date = RealDate;
  };
}
