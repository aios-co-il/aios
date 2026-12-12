// The recording fake network for index.characterization.test.ts: PostgREST,
// edge function calls and Resend answer from the world, and every call is
// logged so a run's calls can be hashed.
// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any, func-style */
import type { WorkerWorld } from "./characterization-world.test-fixture.ts";

const j = (v: unknown, s = 200) =>
  new Response(JSON.stringify(v), {
    status: s,
    headers: { "content-type": "application/json" },
  });
const boom = (what: string) =>
  j({ message: `boom ${what}`, code: "XX000", details: null, hint: null }, 400);

/** A row, or PostgREST's "no rows" for a single-object request. */
function rows(data: Array<any>, accept: string): Response {
  if (!accept.includes("vnd.pgrst.object")) {
    return j(data);
  }
  return data.length
    ? j(data[0])
    : j({ code: "PGRST116", message: "no rows", details: null }, 406);
}

/** PostgREST answers for one request. */
function rest(
  w: WorkerWorld,
  method: string,
  u: URL,
  body: any,
  accept: string,
) {
  const table = u.pathname.replace("/rest/v1/", "");
  const q = (k: string) => u.searchParams.get(k)?.replace(/^\w+\./, "");
  if (table === "report_schedules" && method === "GET") {
    return w.selectFails ? boom(table) : j(w.due);
  }
  if (table === "report_schedules" && method === "PATCH") {
    const claim =
      body?.locked_at && u.searchParams.get("locked_at") === "is.null";
    if (!claim) {
      return new Response(null, { status: 204 });
    }
    const id = q("id") ?? "";
    return rows(w.unclaimed.includes(id) ? [] : [{ id }], accept);
  }
  if (table === "table_shares" || table === "dashboard_shares") {
    if (w.shareFails === method) {
      return boom(table);
    }
    if (method === "GET") {
      const target = q("table_id") ?? q("dashboard_id") ?? "";
      return rows(w.shares[target] ?? [], accept);
    }
    if (method === "POST") {
      return rows([{ share_token: body.share_token }], accept);
    }
    return new Response(null, { status: 204 });
  }
  if (table === "rpc/list_report_whatsapp_senders") {
    return w.sendersFail ? boom(table) : j(w.senders);
  }
  if (table === "tenant_report_settings") {
    const r = w.tenantDefault
      ? [{ whatsapp_integration_id: w.tenantDefault }]
      : [];
    return rows(r, accept);
  }
  return new Response(null, { status: 201 });
}

/** A fetch that answers from `world()` and appends every call to `log`. */
export function recordingFetch(
  world: () => WorkerWorld,
  log: Array<unknown>,
): typeof fetch {
  return (async (input: any, init: any = {}) => {
    const url = typeof input === "string" ? input : (input.url ?? input.href);
    const method = init.method || input.method || "GET";
    const hdr = new Headers(init.headers || input.headers);
    const text = init.body == null ? null : String(init.body);
    const u = new URL(url);
    log.push({
      method,
      host: u.host,
      path: u.pathname,
      query: [...u.searchParams].sort(),
      body: text,
      auth: hdr.get("authorization"),
    });
    const w = world();
    if (u.host === "api.resend.com") {
      return new Response(w.resendReply.t, { status: w.resendReply.s });
    }
    if (u.pathname.startsWith("/functions/v1/")) {
      return new Response(w.functionReply.t, { status: w.functionReply.s });
    }
    const body = text ? JSON.parse(text) : null;
    return rest(w, method, u, body, hdr.get("accept") || "");
  }) as typeof fetch;
}
