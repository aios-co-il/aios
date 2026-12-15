import { assertEquals } from "jsr:@std/assert";

import { createHandler } from "./request.ts";
import { type FakeOptions, fakeClient } from "./request.test-fixture.ts";

const BASE = "https://x.supabase.co/functions/v1/crm-fields";

type Row = Record<string, unknown>;

/** Fields of table t1, out of order, and one of another table. */
function store(): Record<string, Array<Row>> {
  return {
    crm_tables: [{ id: "t1" }],
    crm_fields: [
      { id: "f2", table_id: "t1", position: 2 },
      { id: "f1", table_id: "t1", position: 1 },
      { id: "f9", table_id: "t9", position: 0 },
    ],
  };
}

/** A handler over the fake client. */
function handlerOver(data = store(), options?: FakeOptions) {
  const { db, calls } = fakeClient(data, options);
  return { handle: createHandler(() => db), calls };
}

/** A request with a raw body. */
function send(method: string, body?: string, query = ""): Request {
  return new Request(`${BASE}${query}`, { method, body });
}

Deno.test("preflight, unknown methods and missing sessions", async () => {
  const { handle } = handlerOver();
  const anonymous = handlerOver(store(), { signedIn: false });

  const preflight = await handle(send("OPTIONS"));
  const put = await handle(send("PUT", "{}"));
  const unauthorized = await anonymous.handle(send("GET"));

  assertEquals(preflight.status, 200);
  assertEquals(preflight.headers.get("Access-Control-Allow-Origin"), "*");
  assertEquals(
    [put.status, await put.json()],
    [405, { error: "Method not allowed" }],
  );
  assertEquals(
    [unauthorized.status, await unauthorized.json()],
    [401, { error: "Unauthorized" }],
  );
});

Deno.test("GET lists a table's fields by position", async () => {
  const { handle, calls } = handlerOver();

  const missing = await handle(send("GET"));
  const res = await handle(send("GET", undefined, "?table_id=t1"));

  assertEquals(missing.status, 400);
  assertEquals(await missing.json(), { error: "table_id parameter required" });
  assertEquals(res.status, 200);
  assertEquals(
    (await res.json()).fields.map((f: Row) => f.id),
    ["f2", "f1"],
  );
  assertEquals(calls.find((c) => c.op === "order")?.args, [
    "position",
    { ascending: true },
  ]);
});

Deno.test("POST validates the body and the field type", async () => {
  const { handle } = handlerOver();
  const field = { table_id: "t1", name: "N", key: "n", type: "text" };

  const badJson = await handle(send("POST", "{nope"));
  const missing = await handle(send("POST", JSON.stringify({ name: "N" })));
  const badType = await handle(
    send("POST", JSON.stringify({ ...field, type: "blob" })),
  );
  const noTable = await handle(
    send("POST", JSON.stringify({ ...field, table_id: "tx" })),
  );

  assertEquals(
    [badJson.status, await badJson.json()],
    [400, { error: "Invalid JSON body" }],
  );
  assertEquals(await missing.json(), {
    error: "table_id, name, key, and type are required",
  });
  assertEquals(badType.status, 400);
  assertEquals(
    (await badType.json()).error.startsWith(
      "Invalid field type. Must be one of: text, long_text",
    ),
    true,
  );
  assertEquals(
    [noTable.status, await noTable.json()],
    [404, { error: "Table not found or access denied" }],
  );
});

Deno.test(
  "POST inserts with defaults and takes table_id from the query",
  async () => {
    const { handle, calls } = handlerOver();
    const body = JSON.stringify({ name: "N", key: "n", type: "email" });

    const res = await handle(send("POST", body, "?table_id=t1"));

    assertEquals(res.status, 200);
    const values = {
      table_id: "t1",
      name: "N",
      key: "n",
      type: "email",
      position: 0,
      is_required: false,
      is_visible: true,
      config: {},
    };
    assertEquals(calls.find((c) => c.op === "insert")?.args, [values]);
    assertEquals(await res.json(), { field: { id: "f-new", ...values } });
  },
);

Deno.test(
  "POST answers 409 for a duplicate key and 500 for other errors",
  async () => {
    const field = JSON.stringify({
      table_id: "t1",
      name: "N",
      key: "n",
      type: "text",
    });
    const duplicate = handlerOver(store(), {
      writeError: { code: "23505", message: "dup" },
    });
    const broken = handlerOver(store(), {
      writeError: { code: "42P01", message: "boom" },
    });

    const conflict = await duplicate.handle(send("POST", field));
    const failure = await broken.handle(send("POST", field));

    assertEquals(
      [conflict.status, await conflict.json()],
      [409, { error: "Field key already exists for this table" }],
    );
    assertEquals(failure.status, 500);
    assertEquals(await failure.json(), {
      error: "boom",
      details: { code: "42P01", message: "boom" },
    });
  },
);

Deno.test(
  "PATCH sets only the given fields with a fresh updated_at",
  async () => {
    const { handle, calls } = handlerOver({ crm_fields: [{ id: "f1" }] });

    const missing = await handle(send("PATCH", JSON.stringify({ name: "x" })));
    const badJson = await handle(send("PATCH", "{"));
    const res = await handle(
      send(
        "PATCH",
        JSON.stringify({
          field_id: "f1",
          name: "",
          position: 0,
          is_visible: false,
        }),
      ),
    );

    assertEquals(
      [missing.status, await missing.json()],
      [400, { error: "field_id required" }],
    );
    assertEquals(badJson.status, 400);
    assertEquals(res.status, 200);
    const update = calls.find((c) => c.op === "update")?.args[0] as Row;
    assertEquals(typeof update.updated_at, "string");
    assertEquals(
      { ...update, updated_at: "" },
      { updated_at: "", position: 0, is_visible: false },
    );
    assertEquals(calls.filter((c) => c.op === "eq").at(-1)?.args, ["id", "f1"]);
  },
);

Deno.test("DELETE removes the field by id", async () => {
  const { handle, calls } = handlerOver();
  const failing = handlerOver(store(), { writeError: { message: "rls" } });

  const missing = await handle(send("DELETE", "{}"));
  const empty = await handle(send("DELETE"));
  const res = await handle(send("DELETE", JSON.stringify({ field_id: "f1" })));
  const failed = await failing.handle(
    send("DELETE", JSON.stringify({ field_id: "f1" })),
  );

  assertEquals([missing.status, empty.status], [400, 400]);
  assertEquals([res.status, await res.json()], [200, { success: true }]);
  assertEquals(calls.filter((c) => c.op === "delete").length, 1);
  assertEquals([failed.status, (await failed.json()).error], [500, "rls"]);
});
