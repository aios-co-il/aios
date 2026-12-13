// The recording fake network for handler.characterization.test.ts: every
// outbound call (Supabase auth/REST/functions, anything else) is answered from
// the scenario and logged, so a run's responses + calls can be hashed.
// deno-lint-ignore-file no-explicit-any
export type Scenario = {
  name: string;
  task: Record<string, unknown> | null;
  data?: Record<string, unknown>;
  fn?: Record<string, { s?: number; b?: unknown; throw?: boolean }>;
  fail?: Array<string>;
  body?: Record<string, unknown>;
  rawBody?: string;
  noAuth?: boolean;
  user?: boolean;
  options?: boolean;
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
  return (async (input: any, init: any = {}) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const method = init.method || input.method || "GET";
    const hdr = new Headers(init.headers || input.headers);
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
    });
    const s = sc();
    const u = new URL(url);
    if (u.host !== "sb.test") {
      return j({ ok: 1 });
    }
    if (u.pathname.startsWith("/auth/v1/user")) {
      return j({ id: "u1", aud: "authenticated" });
    }
    if (u.pathname.startsWith("/functions/v1/")) {
      const r = s.fn?.[u.pathname.slice(14)] ?? {
        s: 200,
        b: { success: true, ok: true },
      };
      if (r.throw) {
        throw new Error("net down");
      }
      return typeof r.b === "string"
        ? new Response(r.b, { status: r.s })
        : j(r.b, r.s);
    }
    const single = (hdr.get("accept") || "").includes("vnd.pgrst.object");
    const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
    if (s.fail?.includes(key)) {
      return j({ message: `boom ${key}` }, 400);
    }
    let d: any = s.data?.[key];
    if (typeof d === "function") {
      d = d(u);
    }
    if (d === undefined) {
      d = key === "GET agent_tasks" ? [s.task] : [];
    }
    if (single) {
      const v = Array.isArray(d) ? (d[0] ?? null) : d;
      return v === null ? j(null, 406) : j(v);
    }
    return j(d);
  }) as typeof fetch;
}
