// The recording fake network for handler.characterization.test.ts:
// every outbound call (Supabase REST/RPC/functions, provider APIs) is answered
// from the scenario and logged, so a run's responses + calls can be hashed.
export type Answer = { s: number; b: unknown };
export type Scenario = {
  name: string;
  env: Record<string, string>;
  data: Record<string, unknown>;
  ext?: Record<string, Answer>;
  fn?: Record<string, Answer>;
  fail?: Array<string>;
  down?: Array<string>;
  rpc?: boolean;
  options?: boolean;
};

export const ENV_KEYS = [
  "OPENAI_API_KEY",
  "RECALL_API_KEY",
  "RECALL_MONTHLY_HOURS_BUDGET",
];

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
  return (async (
    input: Parameters<typeof fetch>[0],
    init: RequestInit = {},
  ) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method =
      init.method ||
      (input instanceof Request ? input.method : undefined) ||
      "GET";
    const hdr = new Headers(
      init.headers || (input instanceof Request ? input.headers : undefined),
    );
    let body = init.body ?? null;
    if (body && typeof body !== "string") {
      body = String(body);
    }
    log.push({
      method,
      url: decodeURIComponent(url),
      body,
      accept: hdr.get("accept"),
      auth: hdr.get("authorization"),
      xkey: hdr.get("x-api-key"),
    });
    const s = sc();
    const u = new URL(url);
    if (s.down?.includes(u.host)) {
      throw new Error(`down ${u.host}`);
    }
    if (u.host !== "sb.test") {
      const r = s.ext?.[u.host] ?? { s: 200, b: { ok: 1 } };
      return j(r.b, r.s);
    }
    if (u.pathname.startsWith("/functions/v1/")) {
      const r = s.fn?.[u.pathname.slice(14)] ?? { s: 401, b: {} };
      return j(r.b, r.s);
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
    if (s.fail?.includes(key)) {
      return j({ message: `boom ${key}` }, 400);
    }
    let d: unknown = s.data[key];
    if (d === undefined) {
      d = [];
    }
    if (typeof d === "function") {
      d = d(u);
    }
    if (single) {
      const v = Array.isArray(d) ? (d[0] ?? null) : d;
      return v === null ? j(null, 406) : j(v);
    }
    return j(d);
  }) as typeof fetch;
}
