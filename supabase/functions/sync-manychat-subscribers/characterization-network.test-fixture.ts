// The recording fake network for handler.characterization.test.ts: Supabase
// auth, REST and rpc answer from the scenario's world, and every call is
// logged so a run's responses and calls can be hashed.

/** One request to the handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  auth?: string;
  rawBody?: string;
  body?: unknown;
  /** Token → user id that /auth/v1/user accepts. */
  users: Record<string, string>;
  /** REST rows per key ("GET clients", "GET leads:or", "rpc/get_user_tenant_id"...). */
  data: Record<string, unknown>;
  /** Keys answered with a PostgREST error. */
  fail: Array<string>;
  /** Client or lead ids whose update fails. */
  failUpdates: Array<string>;
};

/** A JSON response. */
function j(v: unknown, s = 200): Response {
  return new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
}

/** The key a REST request is answered by. */
function keyOf(u: URL, method: string): string {
  const path = u.pathname.replace("/rest/v1/", "");
  if (path.startsWith("rpc/") || method !== "GET") {
    return `${method} ${path}`;
  }
  return u.searchParams.has("or") ? `GET ${path}:or` : `GET ${path}`;
}

/** Rows narrowed by a `tenant_id=in.(...)` filter, when the request has one. */
function inTenants(u: URL, d: unknown): unknown {
  const f = u.searchParams.get("tenant_id") ?? "";
  if (!f.startsWith("in.(") || !Array.isArray(d)) {
    return d;
  }
  const ids = f.slice(4, -1).split(",");
  return d.filter(
    (row: unknown) =>
      typeof row === "object" &&
      row !== null &&
      "tenant_id" in row &&
      typeof row.tenant_id === "string" &&
      ids.includes(row.tenant_id),
  );
}

/** The answer to a REST call. */
function rest(s: Scenario, u: URL, method: string, single: boolean): Response {
  const key = keyOf(u, method);
  if (s.fail.includes(key)) {
    return j({ message: `boom ${key}`, code: "XX000" }, 400);
  }
  if (method === "PATCH") {
    const id = (u.searchParams.get("id") ?? "").replace("eq.", "");
    return s.failUpdates.includes(id)
      ? j({ message: `update ${id} failed`, code: "XX000" }, 400)
      : new Response(null, { status: 204 });
  }
  const d = inTenants(
    u,
    s.data[key] ?? (key.startsWith("POST rpc/") ? null : []),
  );
  if (!single) {
    return j(d);
  }
  const rows = Array.isArray(d) ? d : [d];
  return rows.length === 1 && rows[0] !== null
    ? j(rows[0])
    : j({ code: "PGRST116", message: "no rows" }, 406);
}

/** The /auth/v1/user answer for the bearer token. */
function authUser(s: Scenario, authorization: string | null): Response {
  const token = (authorization || "").replace(/^Bearer\s+/i, "");
  const id = s.users[token];
  return id
    ? j({ id, aud: "authenticated", role: "authenticated" })
    : j({ code: 401, error_code: "bad_jwt", msg: "invalid JWT" }, 401);
}

/** A fetch that answers from `sc()` and appends every call to `log`. */
export function recordingFetch(
  sc: () => Scenario,
  log: Array<unknown>,
): typeof fetch {
  return async (input, init = {}) => {
    const request = input instanceof Request ? input : undefined;
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method = init.method || request?.method || "GET";
    const hdr = new Headers(init.headers || request?.headers);
    const u = new URL(url);
    log.push({
      method,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body: init.body == null ? null : String(init.body),
    });
    const s = sc();
    if (u.pathname === "/auth/v1/user") {
      return authUser(s, hdr.get("authorization"));
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    return rest(s, u, method, single);
  };
}
