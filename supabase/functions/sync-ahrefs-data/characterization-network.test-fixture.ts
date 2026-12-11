// The recording fake network for handler.characterization.test.ts: Supabase
// auth and REST and the Ahrefs API are answered from the scenario, and every
// call is logged so a run's responses and calls can be hashed.
// deno-lint-ignore-file no-explicit-any

/** One request to the served handler and the world it meets. */
export type Scenario = {
  name: string;
  options?: boolean;
  env: Record<string, string | null>;
  auth?: string;
  rawBody?: string;
  body?: Record<string, unknown>;
  /** REST rows keyed by "GET table". */
  data: Record<string, unknown>;
  /** REST calls ("METHOD table") that answer with an error. */
  fail: Array<string>;
  /** The Ahrefs answer: status and JSON (or text when `text`). */
  ahrefs: { s: number; b: unknown; text?: boolean };
};

/** The signed-in caller of "Bearer user-ok". */
export const USER_ID = "22222222-2222-4222-8222-222222222222";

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
    const url = typeof input === "string" ? input : (input.url ?? input.href);
    const method = init.method || input.method || "GET";
    const hdr = new Headers(init.headers || input.headers);
    const body = init.body == null ? null : String(init.body);
    const u = new URL(url);
    log.push({
      method,
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body,
      auth: hdr.get("authorization"),
    });
    const s = sc();
    if (u.host !== "sb.test") {
      return s.ahrefs.text
        ? new Response(String(s.ahrefs.b), { status: s.ahrefs.s })
        : j(s.ahrefs.b, s.ahrefs.s);
    }
    if (u.pathname === "/auth/v1/user") {
      return hdr.get("authorization") === "Bearer user-ok"
        ? j({ id: USER_ID, aud: "authenticated", role: "authenticated" })
        : j({ message: "invalid JWT" }, 401);
    }
    const key = `${method} ${u.pathname.replace("/rest/v1/", "")}`;
    if (s.fail.includes(key)) {
      return j({ message: `boom ${key}`, code: "XX000" }, 400);
    }
    if (method !== "GET" && key in s.data) {
      return j(s.data[key]);
    }
    if (method !== "GET") {
      return new Response(null, { status: method === "POST" ? 201 : 204 });
    }
    const d = s.data[key] ?? [];
    if ((hdr.get("accept") || "").includes("vnd.pgrst.object")) {
      const v = Array.isArray(d) ? (d[0] ?? null) : d;
      return v === null
        ? j({ code: "PGRST116", message: "no rows" }, 406)
        : j(v);
    }
    return j(d);
  }) as typeof fetch;
}

/**
 * The log with the two access lookups (tenant_users and rpc/is_super_admin,
 * which tenantUserAccess runs at once) in a fixed order: which of them
 * reaches fetch first depends on the supabase-js version.
 */
export function inStableOrder(log: Array<unknown>): Array<unknown> {
  const isAccess = (e: any) =>
    e?.path === "/rest/v1/tenant_users" ||
    e?.path === "/rest/v1/rpc/is_super_admin";
  const out = [...log];
  for (let i = 0; i + 1 < out.length; i++) {
    if (isAccess(out[i]) && isAccess(out[i + 1])) {
      const pair = [out[i], out[i + 1]].sort((a: any, b: any) =>
        a.path < b.path ? -1 : 1,
      );
      out.splice(i, 2, ...pair);
      i++;
    }
  }
  return out;
}
