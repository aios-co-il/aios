// The recording fake network for handler.characterization.test.ts: Supabase
// auth and REST answer from the scenario's world, DataForSEO and SerpApi from
// its canned answers, and every call is logged so a run can be hashed.

/** A canned HTTP answer: a JSON body with a status, "throw" or "html". */
export type Canned = { status: number; body: unknown } | "throw" | "html";

/** One request to the handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  auth?: string;
  action?: string;
  rawBody?: string;
  body?: unknown;
  /** Token → user id that /auth/v1/user accepts. */
  users: Record<string, string>;
  activeTenant: string | null;
  memberTenant: string | null;
  /** integration_type → the tenant's row, or none. */
  integrations: Record<string, Record<string, unknown> | undefined>;
  /** REST writes ("PATCH"/"POST") answered with an error. */
  failWrites?: boolean;
  dataforseo: Canned;
  serpapi: Canned;
};

/** A JSON response. */
function j(v: unknown, s = 200): Response {
  return new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
}

/** A canned answer as a Response; "throw" throws with a fixed stack. */
function cannedResponse(c: Canned): Response {
  if (c === "throw") {
    const e = new Error("network down");
    e.stack = "Error: network down";
    throw e;
  }
  if (c === "html") {
    return new Response("<html>oops</html>", { status: 502 });
  }
  return j(c.body, c.status);
}

/** The value of an `eq.` filter, or null. */
function eqOf(u: URL, column: string): string | null {
  const v = u.searchParams.get(column);
  return v?.startsWith("eq.") ? v.slice(3) : null;
}

/** The rows a REST read finds in the scenario's world. */
function readRows(s: Scenario, u: URL): Array<unknown> {
  const table = u.pathname.replace("/rest/v1/", "");
  if (table === "user_active_tenant") {
    return s.activeTenant ? [{ tenant_id: s.activeTenant }] : [];
  }
  if (table === "tenant_users") {
    return s.memberTenant ? [{ tenant_id: s.memberTenant }] : [];
  }
  const type = eqOf(u, "integration_type") ?? "";
  const row = s.integrations[type];
  if (!row || (eqOf(u, "is_active") === "true" && !row.is_active)) {
    return [];
  }
  const cols = (u.searchParams.get("select") || "*").split(",");
  return [
    cols[0] === "*"
      ? row
      : Object.fromEntries(cols.map((c) => [c.trim(), row[c.trim()] ?? null])),
  ];
}

/** The answer to a REST call. */
function rest(s: Scenario, u: URL, method: string, single: boolean): Response {
  if (method !== "GET") {
    return s.failWrites
      ? j({ message: "write failed", code: "XX000" }, 400)
      : new Response(null, { status: method === "POST" ? 201 : 204 });
  }
  const rows = readRows(s, u);
  if (!single) {
    return j(rows);
  }
  return rows.length === 1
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
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body: init.body == null ? null : String(init.body),
      authorization: u.host === "sb.test" ? null : hdr.get("authorization"),
    });
    const s = sc();
    if (u.host === "api.dataforseo.com") {
      return cannedResponse(s.dataforseo);
    }
    if (u.host === "serpapi.com") {
      return cannedResponse(s.serpapi);
    }
    if (u.pathname === "/auth/v1/user") {
      return authUser(s, hdr.get("authorization"));
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    return rest(s, u, method, single);
  };
}
