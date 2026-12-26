/**
 * A fetch that serves Supabase's REST, RPC and auth endpoints from memory, so
 * a test can run an edge function's real handler, supabase-js included.
 *
 * - GET /rest/v1/<table>: the rows matching its eq./neq./is./in./lt./lte./
 *   gt./gte./like. filters, each optionally negated with not., limited (order
 *   is not applied); simple OR clauses are supported. Any other operator throws, so a test cannot pass on a
 *   filter the fake ignores.
 *   A `.single()` read gets the one row as an object, else PostgREST's 406.
 * - POST, PATCH, DELETE /rest/v1/<table>: recorded in `calls`, answered empty.
 *   An insert read back (`.insert().select()`) is answered with the posted
 *   rows, each given an id when it has none; `tables` stays as seeded.
 * - `stateful`: writes change `tables` instead. An insert appends its rows
 *   over `defaults[table]()` (the columns the database would default), and a
 *   DELETE removes the rows its filters match, answering them when asked.
 * - POST /rest/v1/rpc/<fn>: rpc[fn](args).
 * - GET /auth/v1/user: the user `users` maps the bearer token to, else 401.
 * - `failing[table or fn]`: that call answers a PostgREST error.
 * - Any other URL goes to `other` (404 when unset).
 */

import { type Row, selectRows } from "./fake-supabase-rows.ts";

/** One request the fake received. */
export type HttpCall = { method: string; url: URL; body: unknown };

export type FakeSupabaseHttpOptions = {
  supabaseUrl: string;
  tables?: Record<string, Array<Row>>;
  rpc?: Record<string, (args: Row) => unknown>;
  users?: Record<string, string>;
  failing?: Record<string, string>;
  other?: (url: URL, body: unknown) => Response;
  stateful?: boolean;
  defaults?: Record<string, () => Row>;
};

/** The fake fetch and every request it received. */
export function fakeSupabaseHttp(opts: FakeSupabaseHttpOptions) {
  const calls: Array<HttpCall> = [];
  const tables = opts.tables ?? {};
  const impl = async (
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.text();
    const body: unknown = text ? parseBody(text) : null;
    calls.push({ method: request.method, url, body });
    if (!request.url.startsWith(opts.supabaseUrl)) {
      return opts.other?.(url, body) ?? json({ error: "unexpected" }, 404);
    }
    if (url.pathname === "/auth/v1/user") {
      const token = (request.headers.get("authorization") ?? "").slice(7);
      const id = opts.users?.[token];
      return id
        ? json({ id, aud: "authenticated" })
        : json({ msg: "bad jwt" }, 401);
    }
    const name = url.pathname.replace(/^\/rest\/v1\/(rpc\/)?/, "");
    if (opts.failing?.[name]) {
      return json({ message: opts.failing[name], code: "XX000" }, 400);
    }
    if (url.pathname.startsWith("/rest/v1/rpc/")) {
      return json(opts.rpc?.[name]?.(isRow(body) ? body : {}) ?? null);
    }
    if (opts.stateful && ["POST", "DELETE"].includes(request.method)) {
      const rows = (tables[name] ??= []);
      const written =
        request.method === "POST"
          ? insertedRows(body).map((row) => ({
              ...opts.defaults?.[name]?.(),
              ...row,
            }))
          : selectRows(rows, url.searchParams);
      tables[name] =
        request.method === "POST"
          ? [...rows, ...written]
          : rows.filter((row) => !written.includes(row));
      const status = request.method === "POST" ? 201 : 200;
      if (!returnsRows(request)) {
        return new Response(null, { status: status === 201 ? 201 : 204 });
      }
      return json(wantsObject(request) ? written[0] : written, status);
    }
    if (request.method === "POST" && returnsRows(request)) {
      const inserted = insertedRows(body);
      return json(wantsObject(request) ? inserted[0] : inserted, 201);
    }
    if (request.method !== "GET") {
      return new Response(null, {
        status: request.method === "POST" ? 201 : 204,
      });
    }
    const rows = selectRows(tables[name] ?? [], url.searchParams);
    // .single() asks for one object, as PostgREST answers it.
    if (wantsObject(request)) {
      return rows.length === 1
        ? json(rows[0])
        : json({ code: "PGRST116", message: `${rows.length} rows` }, 406);
    }
    return json(rows);
  };
  return { fetch: impl, calls };
}

/** Whether the request asks for one object, as `.single()` does. */
function wantsObject(request: Request): boolean {
  return !!request.headers.get("accept")?.includes("vnd.pgrst.object+json");
}

/** Whether a write asks for its rows back, as `.insert().select()` does. */
function returnsRows(request: Request): boolean {
  return !!request.headers.get("prefer")?.includes("return=representation");
}

/** The posted rows as the database would return them: each with an id. */
function insertedRows(body: unknown): Array<Row> {
  const rows = (Array.isArray(body) ? body : [body]).filter(isRow);

  return rows.map((row) => ({ id: crypto.randomUUID(), ...row }));
}

/** A JSON body parsed; any other body (an OAuth form post, say) as its text. */
function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Whether a parsed body is a plain object. */
function isRow(value: unknown): value is Row {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** A JSON response. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
