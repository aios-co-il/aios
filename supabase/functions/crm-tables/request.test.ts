import { assertEquals } from "jsr:@std/assert";
import { createHandler } from "./request.ts";
import { type FakeOptions, fakeClients } from "./request.test-fixture.ts";
import {
  OTHER_TENANT,
  TENANT_ID,
  USER_ID,
  tenantTables,
} from "./tables.test-fixture.ts";

const BASE = "https://x.supabase.co/functions/v1/crm-tables";

type Row = Record<string, unknown>;

/** A handler over the fake tables. */
function handlerOver(store: Record<string, Array<Row>>, options?: FakeOptions) {
  const { user, admin, writes } = fakeClients(store, options);
  const handle = createHandler({
    userClient: () => user,
    adminClient: () => admin,
  });
  return { handle, writes };
}

/** A JSON request. */
function send(method: string, body: unknown): Request {
  return new Request(BASE, {
    method,
    headers: { Authorization: "Bearer t" },
    body: JSON.stringify(body),
  });
}

/** The ids of a list of rows. */
function ids(rows: Array<{ id: string }>): Array<string> {
  return rows.map((row) => row.id);
}

Deno.test("preflight and unknown methods", async () => {
  const { handle } = handlerOver({});

  const preflight = await handle(new Request(BASE, { method: "OPTIONS" }));
  const put = await handle(send("PUT", {}));

  assertEquals(preflight.status, 200);
  assertEquals(
    preflight.headers.get("Access-Control-Allow-Methods"),
    "GET, POST, PATCH, DELETE, OPTIONS",
  );
  assertEquals(put.status, 405);
});

Deno.test("a request without a session is unauthorized", async () => {
  const { handle } = handlerOver({}, { userId: null });

  const res = await handle(new Request(BASE));

  assertEquals(res.status, 401);
  assertEquals(await res.json(), { error: "Unauthorized" });
});

Deno.test(
  "GET lists own, shared, owned-agency and client-linked tables once",
  async () => {
    const { handle } = handlerOver(tenantTables());

    const res = await handle(new Request(`${BASE}?tenant_id=${TENANT_ID}`));

    assertEquals(ids(await res.json()), [
      "own",
      "legacy",
      "shared",
      "owned-foreign",
      "by-client",
    ]);
  },
);

Deno.test(
  "GET for a client keeps its tables and legacy settings links",
  async () => {
    const { handle } = handlerOver(tenantTables());

    const res = await handle(
      new Request(`${BASE}?tenant_id=${TENANT_ID}&client_id=cl-own`),
    );

    assertEquals(ids(await res.json()), ["own", "legacy", "by-client"]);
  },
);

Deno.test(
  "GET also lists another tenant's reports of the clients the caller works on",
  async () => {
    const { handle } = handlerOver(tenantTables(), {
      rpc: { get_user_client_ids: ["cl-x"] },
    });
    const url = `${BASE}?tenant_id=${TENANT_ID}`;

    const all = ids(await (await handle(new Request(url))).json());
    const other = await handle(new Request(`${url}&agency_id=ag-own`));

    assertEquals(all.at(-1), "stranger");
    assertEquals(ids(await other.json()).includes("stranger"), false);
  },
);

Deno.test("GET ignores a tenant the user is not in", async () => {
  const { handle } = handlerOver(tenantTables(), {
    rpc: { get_user_tenant_id: OTHER_TENANT },
  });

  const res = await handle(new Request(`${BASE}?tenant_id=tenant-evil`));

  assertEquals(ids(await res.json()), [
    "shared",
    "owned-foreign",
    "by-client",
    "stranger",
  ]);
});

Deno.test("POST without a name or slug is refused", async () => {
  const { handle, writes } = handlerOver(tenantTables());

  const res = await handle(send("POST", { name: "x" }));

  assertEquals(res.status, 400);
  assertEquals(writes, []);
});

Deno.test(
  "POST files the table under the client's agency's tenant",
  async () => {
    const { handle, writes } = handlerOver(tenantTables());

    const res = await handle(
      send("POST", { name: "T", slug: "t", clientId: "cl-own" }),
    );

    assertEquals(res.status, 200);
    assertEquals(writes, [
      {
        client: "user",
        table: "crm_tables",
        op: "insert",
        values: {
          tenant_id: TENANT_ID,
          name: "T",
          slug: "t",
          description: undefined,
          icon: undefined,
          category: undefined,
          integration_type: null,
          integration_settings: {},
          agency_id: "ag-own",
          client_id: "cl-own",
          created_by: USER_ID,
        },
      },
    ]);
  },
);

Deno.test("POST blocked by RLS inserts for a campaigner's client", async () => {
  const store = {
    ...tenantTables(),
    user_roles: [{ user_id: USER_ID, role: "campaigner" }],
    profiles: [{ id: USER_ID, campaigner_id: "camp-1" }],
    campaigner_agencies: [],
    client_team: [{ campaigner_id: "camp-1", client_id: "cl-own" }],
  };
  const { handle, writes } = handlerOver(store, { denyInsert: true });

  const res = await handle(
    send("POST", { name: "T", slug: "t", client_id: "cl-own" }),
  );

  assertEquals(res.status, 200);
  assertEquals(
    writes.map((w) => [w.client, w.op]),
    [["admin", "insert"]],
  );
});

Deno.test(
  "POST blocked by RLS outside every scope is forbidden or fails",
  async () => {
    const store = {
      ...tenantTables(),
      user_roles: [{ user_id: USER_ID, role: "campaigner" }],
      profiles: [{ id: USER_ID, campaigner_id: "camp-1" }],
      campaigner_agencies: [],
      client_team: [],
    };
    const rpc = { get_user_tenant_id: TENANT_ID };
    const scoped = handlerOver(store, { denyInsert: true, rpc });
    const unscoped = handlerOver(tenantTables(), {
      denyInsert: true,
      rpc: { ...rpc, user_has_seo_scope: false },
    });

    const forbidden = await scoped.handle(
      send("POST", { name: "T", slug: "t", client_id: "cl-x" }),
    );
    const failed = await unscoped.handle(
      send("POST", { name: "T", slug: "t", client_id: "cl-x" }),
    );

    assertEquals(forbidden.status, 403);
    assertEquals(failed.status, 500);
    assertEquals(await failed.json(), { error: "CRM request failed" });
    assertEquals(scoped.writes, []);
  },
);

Deno.test(
  "PATCH merges settings and keeps the client link in sync",
  async () => {
    const store = tenantTables();
    (store.crm_tables[0] as Row).integration_settings = { a: 1 };
    const { handle, writes } = handlerOver(store);

    const res = await handle(
      send("PATCH", { tableId: "own", integration_settings: { b: 2 } }),
    );
    const values = writes[0].values ?? {};

    assertEquals(res.status, 200);
    assertEquals(values.integration_settings, { a: 1, b: 2 });
    assertEquals("client_id" in values, false);
  },
);

Deno.test("PATCH without a table id is refused", async () => {
  const { handle } = handlerOver({});

  const res = await handle(send("PATCH", { name: "x" }));
  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "Table ID required" });
});

Deno.test(
  "PATCH hidden by RLS links a campaigner's table with the service role",
  async () => {
    const store = {
      ...tenantTables(),
      user_roles: [{ user_id: USER_ID, role: "campaigner" }],
      profiles: [{ id: USER_ID, campaigner_id: "camp-1" }],
      campaigner_agencies: [{ campaigner_id: "camp-1", agency_id: "ag-own" }],
      client_team: [],
    };
    const { handle, writes } = handlerOver(store, { denyUpdate: true });

    const linked = await handle(
      send("PATCH", { table_id: "owned-foreign", client_id: "cl-own" }),
    );
    const renamed = await handle(
      send("PATCH", { table_id: "owned-foreign", name: "new" }),
    );

    assertEquals(linked.status, 200);
    assertEquals(
      writes.map((w) => [w.client, w.op]),
      [["admin", "update"]],
    );
    assertEquals(renamed.status, 403);
  },
);

Deno.test("DELETE needs a table id and deletes it", async () => {
  const { handle, writes } = handlerOver(tenantTables());

  const missing = await handle(send("DELETE", {}));
  const deleted = await handle(send("DELETE", { table_id: "own" }));

  assertEquals(missing.status, 400);
  assertEquals(await deleted.json(), { success: true });
  assertEquals(
    writes.map((w) => [w.client, w.op]),
    [["user", "delete"]],
  );
});
