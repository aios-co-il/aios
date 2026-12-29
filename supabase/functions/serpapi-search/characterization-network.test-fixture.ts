// The recording fake network for handler.characterization.test.ts: Supabase
// auth and REST, DataForSEO and SerpAPI are answered from the scenario, and
// every call is logged so a run's responses and calls can be hashed.

/** A canned HTTP answer: status and JSON body (or raw text). */
export type Answer = { s: number; b: unknown; text?: boolean };

/** One request to the served handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  token?: string;
  rawBody?: string;
  body?: Record<string, unknown>;
  /** REST rows keyed by "METHOD table", or "GET tenant_integrations:<type>". */
  data: Record<string, unknown>;
  fail?: Array<string>;
  /** Provider answers keyed by "host path" or "host path keyword". */
  ext: Record<string, Answer>;
  down?: Array<string>;
};

const j = (v: unknown, s = 200) =>
  new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });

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
      auth: u.host === "sb.test" ? null : hdr.get("authorization"),
    });
    const s = sc();
    if (s.down?.includes(u.host)) {
      throw new Error(`down ${u.host}`);
    }
    if (u.host !== "sb.test") {
      return providerAnswer(s, u, body);
    }
    if (u.pathname === "/auth/v1/user") {
      const token = (hdr.get("authorization") || "").slice(7);
      return token === "user-ok"
        ? j({ id: "user-1", aud: "authenticated", role: "authenticated" })
        : j({ message: "invalid JWT" }, 401);
    }
    return restAnswer(s, u, method, hdr);
  };
}

/** DataForSEO / SerpAPI: per keyword when the scenario names one. */
function providerAnswer(s: Scenario, u: URL, body: string | null): Response {
  const keyword =
    u.searchParams.get("q") ??
    (body ? (JSON.parse(body)?.[0]?.keyword ?? "") : "");
  const answer = s.ext[`${u.host} ${u.pathname} ${keyword}`] ??
    s.ext[`${u.host} ${u.pathname}`] ?? { s: 500, b: { error: "no answer" } };
  if (answer.text) {
    return new Response(String(answer.b), { status: answer.s });
  }
  return j(answer.b, answer.s);
}

/** PostgREST: rows by table (tenant_integrations also by type). */
function restAnswer(
  s: Scenario,
  u: URL,
  method: string,
  hdr: Headers,
): Response {
  const table = u.pathname.replace("/rest/v1/", "");
  const type = (u.searchParams.get("integration_type") || "").replace(
    "eq.",
    "",
  );
  const key =
    table === "tenant_integrations" && method === "GET"
      ? `GET ${table}:${type}`
      : `${method} ${table}`;
  if (s.fail?.includes(key)) {
    return j({ message: `boom ${key}`, code: "XX000" }, 400);
  }
  if (method !== "GET") {
    return new Response(null, { status: method === "POST" ? 201 : 204 });
  }
  const d = s.data[key] ?? [];
  if ((hdr.get("accept") || "").includes("vnd.pgrst.object")) {
    const v = Array.isArray(d) ? (d[0] ?? null) : d;
    return v === null ? j({ code: "PGRST116", message: "no rows" }, 406) : j(v);
  }
  return j(d);
}
