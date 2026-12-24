import { assertEquals } from "jsr:@std/assert";
import { createHandler } from "./request.ts";
import {
  type FakeOptions,
  USER_ID,
  fakeClients,
} from "./request.test-fixture.ts";

const BASE = "https://x.supabase.co/functions/v1/crm-records";

const TENANT = "tenant-own";

const ACCESS = {
  get_user_tenant_id: TENANT,
  user_can_access_crm_table: true,
};

type Row = Record<string, unknown>;

/** A handler over the fake tables; RPCs default to a member with table access. */
function handlerOver(store: Record<string, Array<Row>>, options?: FakeOptions) {
  const { user, admin, writes } = fakeClients(store, {
    rpc: ACCESS,
    ...options,
  });
  const handle = createHandler({
    userClient: () => user,
    adminClient: () => admin,
  });
  return { handle, writes };
}

/** A JSON request. */
function send(method: string, body: unknown): Request {
  return new Request(BASE, { method, body: JSON.stringify(body) });
}

/** A GSC table in another tenant with three rows, and one row of ours. */
function records(): Record<string, Array<Row>> {
  return {
    crm_tables: [
      { id: "t1", tenant_id: "tenant-table", integration_type: "gsc" },
    ],
    crm_records: [
      row("a", "t1", "tenant-table", {
        date: "2026-11-01",
        query: "x",
        clicks: 2,
        impressions: 10,
        position: 3,
      }),
      row("b", "t1", "tenant-table", {
        date: "2026-11-03",
        query: "x",
        clicks: 1,
        impressions: 30,
        position: 5,
      }),
      row("c", "t1", "tenant-table", {
        date: "2026-11-02",
        query: "y",
        clicks: 0,
        impressions: 5,
        position: 0,
      }),
      row("mine", "t1", TENANT, { date: "2026-11-04", n: 1 }),
    ],
  };
}

/** A crm_records row. */
function row(id: string, tableId: string, tenantId: string, data: Row): Row {
  return { id, table_id: tableId, tenant_id: tenantId, data };
}

Deno.test("preflight, unknown methods and missing sessions", async () => {
  const { handle } = handlerOver({});
  const anonymous = handlerOver({}, { userId: null });

  const preflight = await handle(new Request(BASE, { method: "OPTIONS" }));
  const put = await handle(send("PUT", {}));
  const unauthorized = await anonymous.handle(new Request(BASE));

  assertEquals(preflight.status, 200);
  assertEquals(put.status, 405);
  assertEquals(unauthorized.status, 401);
});

Deno.test("a user without a tenant is refused", async () => {
  const { handle } = handlerOver({}, { rpc: {} });

  const res = await handle(new Request(`${BASE}?table_id=t1`));

  assertEquals(res.status, 403);
  assertEquals(await res.json(), {
    error: "No tenant found",
    details: "no rpc get_user_tenant_id",
  });
});

Deno.test("a missing service role key answers 500", async () => {
  const { user } = fakeClients({}, { rpc: ACCESS });
  const handle = createHandler({
    userClient: () => user,
    adminClient: () => null,
  });

  const res = await handle(new Request(`${BASE}?table_id=t1`));

  assertEquals(res.status, 500);
  assertEquals(await res.json(), {
    error: "Server misconfiguration: missing service role key",
  });
});

Deno.test("GET needs a table id, a known table and access to it", async () => {
  const { handle } = handlerOver(records());
  const denied = handlerOver(records(), {
    rpc: { ...ACCESS, user_can_access_crm_table: false },
  });

  const missing = await handle(new Request(BASE));
  const unknown = await handle(new Request(`${BASE}?table_id=nope`));
  const forbidden = await denied.handle(new Request(`${BASE}?table_id=t1`));

  assertEquals(missing.status, 400);
  assertEquals(unknown.status, 404);
  assertEquals(forbidden.status, 403);
  assertEquals(await forbidden.json(), { error: "Access denied" });
});

Deno.test(
  "GET returns the table tenant's rows, newest date first",
  async () => {
    const { handle } = handlerOver(records());

    const res = await handle(
      new Request(`${BASE}?table_id=t1&date_filter=last_30_days`),
    );

    assertEquals(
      (await res.json()).map((r: { id: string }) => r.id),
      ["b", "c", "a"],
    );
  },
);

Deno.test("GET aggregated search_console sums queries and totals", async () => {
  const { handle } = handlerOver(records());

  const res = await handle(
    new Request(`${BASE}?table_id=t1&aggregated=search_console`),
  );
  const body = await res.json();

  assertEquals(body.totalRecords, 3);
  assertEquals(
    body.queries.map((q: { query: string }) => q.query),
    ["x", "y"],
  );
  assertEquals(body.totals.clicks, 3);
  assertEquals(body.totals.impressions, 45);
  assertEquals(body.totals.totalQueries, 2);
  assertEquals(body.totals.firstPageQueries, 1);
});

Deno.test(
  "POST needs a table and data, and files the row under the user's tenant",
  async () => {
    const { handle, writes } = handlerOver(records());

    const missing = await handle(send("POST", { table_id: "t1" }));
    const created = await handle(
      send("POST", { table_id: "t1", data: { n: 2 } }),
    );

    assertEquals(missing.status, 400);
    assertEquals(created.status, 201);
    assertEquals(writes, [
      {
        client: "admin",
        table: "crm_records",
        op: "insert",
        values: {
          table_id: "t1",
          tenant_id: TENANT,
          agency_id: null,
          data: { n: 2 },
          created_by: USER_ID,
        },
      },
    ]);
  },
);

Deno.test("a failed write answers a generic 500", async () => {
  const { handle } = handlerOver(records(), { failInsert: true });

  const res = await handle(send("POST", { table_id: "t1", data: {} }));

  assertEquals(res.status, 500);
  assertEquals(await res.json(), { error: "CRM request failed" });
});

Deno.test("PATCH merges data into our tenant's row only", async () => {
  const { handle, writes } = handlerOver(records());

  const foreign = await handle(
    send("PATCH", { record_id: "a", data: { n: 9 } }),
  );
  const merged = await handle(
    send("PATCH", { record_id: "mine", data: { m: 2 } }),
  );

  assertEquals(foreign.status, 404);
  assertEquals(merged.status, 200);
  assertEquals(
    writes.map((w) => w.values),
    [{ data: { date: "2026-11-04", n: 1, m: 2 } }],
  );
});

Deno.test("DELETE removes our tenant's row only", async () => {
  const { handle, writes } = handlerOver(records());

  const missing = await handle(send("DELETE", {}));
  const foreign = await handle(send("DELETE", { record_id: "a" }));
  const deleted = await handle(send("DELETE", { record_id: "mine" }));

  assertEquals(missing.status, 400);
  assertEquals(foreign.status, 403);
  assertEquals(await deleted.json(), { success: true });
  assertEquals(
    writes.map((w) => w.op),
    ["delete"],
  );
});
