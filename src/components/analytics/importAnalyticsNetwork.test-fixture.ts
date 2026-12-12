import type { ImportWorld } from "./importAnalyticsWorld.test-fixture";

/** A JSON response as PostgREST sends it. */
function json(body: unknown, status = 200): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A fetch that answers Supabase REST from the world and logs each call. */
export function importFetch(
  world: ImportWorld,
  calls: Array<string>,
): typeof fetch {
  let sessionInserts = 0;
  return async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push(`${method} ${url.pathname}?${url.search} ${body}`);
    const table = url.pathname.split("/").pop();
    if (method === "GET") {
      return json(table === "clients" ? world.clients : world.configs);
    }
    if (table === "site_tracking_configs") {
      return world.configInsertFails
        ? json({ message: "config insert refused", code: "42501" }, 403)
        : json({ id: "cfg-created" }, 201);
    }
    sessionInserts++;
    const every = world.sessionFailEvery;
    return every && sessionInserts % every === 0
      ? json({ message: `session insert ${sessionInserts} refused` }, 400)
      : json(undefined, 201);
  };
}
