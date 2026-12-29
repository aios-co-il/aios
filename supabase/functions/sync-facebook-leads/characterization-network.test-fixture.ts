// The recording fake network for handler.characterization.test.ts: Supabase
// REST, auth and the Graph API are answered from the scenario, and every call
// is logged so a run's responses and calls can be hashed.

/** One request to the served handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  auth?: string;
  rawBody?: string;
  body?: unknown;
  /** Token → user id that /auth/v1/user accepts. */
  users: Record<string, string>;
  /** REST answers keyed by "GET table:select|filters" or "METHOD table". */
  data: Record<string, unknown>;
  /** Keys answered with a PostgREST error. */
  fail?: Array<string>;
  /** Graph answer per form id: a JSON body, "throw" or "html". */
  fb: Record<string, unknown>;
};

/** A JSON response. */
function j(v: unknown, s = 200): Response {
  return new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
}

/** An error with a fixed stack: supabase-js copies the stack into details. */
function fixedError(message: string): Error {
  const e = new Error(message);
  e.stack = `Error: ${message}`;
  return e;
}

/** The key a REST request is answered by. */
function keyOf(u: URL, method: string): string {
  const table = u.pathname.replace("/rest/v1/", "");
  if (method !== "GET") {
    return `${method} ${table}`;
  }
  const select = (u.searchParams.get("select") || "").replace(/\s/g, "");
  const filters = [...new Set(u.searchParams.keys())]
    .filter((k) => !["select", "order", "limit"].includes(k))
    .sort()
    .join(",");
  return `GET ${table}:${select}|${filters}`;
}

/** The canned answer to a REST request. */
function rest(s: Scenario, key: string, method: string, single: boolean) {
  if (s.fail?.includes(key)) {
    return j({ message: `boom ${key}`, code: "XX000" }, 400);
  }
  const d = s.data[key] ?? (method === "GET" ? [] : null);
  const ok = method === "POST" && !key.startsWith("POST rpc/") ? 201 : 200;
  if (method !== "GET" && d === null) {
    return new Response(null, { status: ok === 201 ? 201 : 204 });
  }
  if (single) {
    const v = Array.isArray(d) ? (d[0] ?? null) : d;
    return v === null
      ? j({ code: "PGRST116", message: "no rows" }, 406)
      : j(v, ok);
  }
  return j(d, ok);
}

/** The /auth/v1/user answer for the bearer token. */
function authUser(s: Scenario, authorization: string | null): Response {
  const token = (authorization || "").replace(/^Bearer\s+/i, "");
  const id = s.users[token];
  return id
    ? j({ id, aud: "authenticated", role: "authenticated" })
    : j({ code: 401, error_code: "bad_jwt", msg: "invalid JWT" }, 401);
}

/** The Graph API answer for a form's leads. */
function graph(s: Scenario, u: URL): Response {
  const formId = u.pathname.split("/")[2] ?? "";
  const v = s.fb[formId];
  if (v === "throw") {
    throw fixedError("graph down");
  }
  if (v === "html") {
    return new Response("<html>oops</html>", { status: 502 });
  }
  return j(v ?? { data: [] });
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
    const body = init.body == null ? null : String(init.body);
    const u = new URL(url);
    log.push({
      method,
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body,
      prefer: hdr.get("prefer"),
    });
    const s = sc();
    if (u.host === "graph.facebook.com") {
      return graph(s, u);
    }
    if (u.pathname === "/auth/v1/user") {
      return authUser(s, hdr.get("authorization"));
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    return rest(s, keyOf(u, method), method, single);
  };
}

/** The log with each run of adjacent concurrent access lookups in one order. */
export function inStableOrder(log: Array<unknown>): Array<unknown> {
  const out = [...log];

  for (let i = 0; i + 1 < out.length; i++) {
    if (isAccess(out[i]) && isAccess(out[i + 1])) {
      const a = JSON.stringify(out[i]);
      const b = JSON.stringify(out[i + 1]);
      if (a > b) {
        [out[i], out[i + 1]] = [out[i + 1], out[i]];
      }
      i++;
    }
  }
  return out;
}

/** Identify the two parallel permission checks in the captured log. */
function isAccess(entry: unknown): entry is { path: string } {
  return (
    typeof entry === "object" &&
    entry !== null &&
    "path" in entry &&
    (entry.path === "/rest/v1/tenant_users" ||
      entry.path === "/rest/v1/rpc/is_super_admin")
  );
}
