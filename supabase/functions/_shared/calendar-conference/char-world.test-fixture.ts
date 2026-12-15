/** A logging stand-in for supabase and fetch, answered from seeded queues, for the calendar-conference characterization. */
import { pick } from "../testing/seeded.ts";

type Answer = { data: unknown; error: { message: string } | null };
type Reply = { ok: boolean; status: number; body: string };

/** The run's log and the seeded answers. */
export const world = {
  log: [] as Array<string>,
  rows: [] as Array<Answer>,
  replies: [] as Array<Reply>,
};

/** The fake supabase client: every chain is logged, each settle takes the next seeded answer. */
export const fakeSupabase = {
  from(table: string) {
    const ops: Array<string> = [];
    const chain: Record<string, unknown> = {};
    for (const op of ["select", "eq", "ilike", "or", "not", "limit"]) {
      chain[op] = (...args: Array<unknown>) => {
        ops.push(`${op}(${args.map((a) => JSON.stringify(a)).join(",")})`);
        return chain;
      };
    }
    function settle(): Promise<Answer> {
      world.log.push(`db ${table}.${ops.join(".")}`);
      return Promise.resolve(world.rows.shift() ?? { data: null, error: null });
    }
    chain.maybeSingle = () => (ops.push("maybeSingle()"), settle());
    chain.then = (ok: (v: Answer) => unknown, bad: (e: unknown) => unknown) =>
      settle().then(ok, bad);
    return chain;
  },
};

/** The fake fetch: logs the request and answers with the next seeded reply. */
export function fakeFetch(
  url: string | URL,
  init: RequestInit = {},
): Promise<Response> {
  const headers = JSON.stringify(init.headers ?? {});
  const body =
    init.body instanceof URLSearchParams
      ? `form:${init.body}`
      : String(init.body ?? "");
  world.log.push(`fetch ${init.method ?? "GET"} ${url} ${headers} ${body}`);
  const reply = world.replies.shift() ?? {
    ok: false,
    status: 599,
    body: "no reply",
  };
  return Promise.resolve(
    new Response(reply.body, { status: reply.ok ? 200 : reply.status }),
  );
}

/** A seeded reply: success with a JSON body, a failure, or a body that is not JSON. */
export function reply(r: () => number, okBody: unknown): Reply {
  return pick(r, [
    { ok: true, status: 200, body: JSON.stringify(okBody) },
    { ok: true, status: 200, body: JSON.stringify(okBody) },
    { ok: true, status: 200, body: JSON.stringify({}) },
    {
      ok: false,
      status: 403,
      body: JSON.stringify({ message: "denied", error: { message: "nope" } }),
    },
    { ok: false, status: 500, body: "<html>boom" },
    { ok: false, status: 401, body: `${"x".repeat(150)}${"y".repeat(150)}` },
    { ok: true, status: 200, body: "not json" },
  ]);
}

/** A seeded campaigners answer. */
export function campaignerRows(r: () => number): Answer {
  return pick(r, [
    { data: [], error: null },
    { data: null, error: null },
    {
      data: [
        { email: "bad", name: "Carmen" },
        { email: " Carmen@X.co ", name: "כרמן" },
      ],
      error: null,
    },
    { data: [{ email: "lily@x.co", name: "Lily" }], error: null },
    { data: null, error: { message: "db down" } },
  ]);
}

/** A seeded tenant_integrations answer for Zoom. */
export function zoomRows(r: () => number): Answer {
  return pick(r, [
    { data: null, error: null },
    { data: { settings: { account_id: "a1", client_id: "c1" } }, error: null },
    {
      data: {
        settings: { account_id: "a1", client_id: "c1", client_secret: "s1" },
      },
      error: null,
    },
    {
      data: {
        settings: { account_id: "a1", client_id: "c1", client_secret: "s1" },
      },
      error: null,
    },
    { data: null, error: { message: "db down" } },
  ]);
}
