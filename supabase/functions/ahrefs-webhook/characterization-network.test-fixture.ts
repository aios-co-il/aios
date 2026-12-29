// The recording fake network for handler.characterization.test.ts: Supabase
// REST is answered from the scenario, and every call is logged so a run's
// responses and calls can be hashed.

/** One request to the served handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  method?: string;
  token?: string;
  rawBody?: string;
  body?: unknown;
  /** REST rows keyed by "GET table:select[:slug]" or "METHOD table". */
  data: Record<string, unknown>;
  /** Keys answered with a PostgREST error. */
  fail?: Array<string>;
  /** Every request throws. */
  down?: boolean;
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
  const table = u.pathname.replace("/rest/v1/", "");
  if (method !== "GET") {
    return `${method} ${table}`;
  }
  const select = (u.searchParams.get("select") || "").replace(/\s/g, "");
  const slug = u.searchParams.has("slug") ? ":slug" : "";
  return `GET ${table}:${select}${slug}`;
}

/** The canned answer to a REST request. */
function answer(s: Scenario, key: string, method: string, single: boolean) {
  if (s.fail?.includes(key)) {
    return j({ message: `boom ${key}`, code: "XX000" }, 400);
  }
  const d = s.data[key] ?? (method === "GET" ? [] : null);
  const ok = method === "POST" ? 201 : 200;
  if (method !== "GET" && d === null) {
    return new Response(null, { status: method === "POST" ? 201 : 204 });
  }
  if (single) {
    const v = Array.isArray(d) ? (d[0] ?? null) : d;
    return v === null
      ? j({ code: "PGRST116", message: "no rows" }, 406)
      : j(v, ok);
  }
  return j(d, ok);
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
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body,
      prefer: hdr.get("prefer"),
    });
    const s = sc();
    if (s.down) {
      // A fixed stack: supabase-js copies it into the error details.
      const down = new Error("network down");
      down.stack = "Error: network down";
      throw down;
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    return answer(s, keyOf(u, method), method, single);
  };
}
