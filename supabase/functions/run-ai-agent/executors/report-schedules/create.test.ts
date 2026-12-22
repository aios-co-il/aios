import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { executeCreateReportSchedule } from "./create.ts";
import { scheduleInput } from "./input.ts";
import { executorClient } from "../executor-client.test-fixture.ts";

const clientId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const tableId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const groupId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const userId = "11111111-1111-4111-8111-111111111111";
const direct = { surface: "agent_direct", userId };
const args = {
  client_id: clientId,
  table_id: tableId,
  frequency: "weekly" as const,
};

/** Answers each read by table, and the insert with the new row. */
function routes(overrides: Record<string, unknown> = {}) {
  const answers: Record<string, unknown> = {
    clients: { id: clientId, whatsapp_group_id: groupId },
    crm_tables: { id: tableId, client_id: clientId },
    whatsapp_groups: { id: groupId },
    report_schedules: [],
    ...overrides,
  };
  return (request: Request) => {
    const table = new URL(request.url).pathname.split("/").pop() ?? "";
    if (request.method === "POST") {
      return { id: "s1", enabled: true, next_run_at: "2026-12-20T07:00:00Z" };
    }
    return answers[table];
  };
}

Deno.test(
  "create_report_schedule saves a tenant WhatsApp table schedule owned by the caller",
  async () => {
    const f = executorClient(routes(), 200, direct);

    const result = await executeCreateReportSchedule(args, f.context);

    assertEquals(result.success, true);
    const insert = f.calls.find((call) => call.method === "POST");
    assertEquals(insert?.body, {
      tenant_id: "t1",
      client_id: clientId,
      target_type: "table",
      table_id: tableId,
      frequency: "weekly",
      day_of_week: 0,
      day_of_month: null,
      send_time: "09:00",
      channels: ["whatsapp"],
      whatsapp_group_id: null,
      message: null,
      enabled: true,
      created_by: userId,
    });
    for (const call of f.calls.filter((c) => c.method === "GET")) {
      assertEquals(new URL(call.url).searchParams.get("tenant_id"), "eq.t1");
    }
  },
);

Deno.test("create_report_schedule refuses another client's table", async () => {
  const f = executorClient(
    routes({ crm_tables: { id: tableId, client_id: "other" } }),
    200,
    direct,
  );

  const result = await executeCreateReportSchedule(args, f.context);

  assertEquals(result.success, false);
  assertEquals(
    f.calls.some((call) => call.method === "POST"),
    false,
  );
});

Deno.test(
  "create_report_schedule refuses a table the client already has scheduled",
  async () => {
    const f = executorClient(
      routes({ report_schedules: [{ id: "old" }] }),
      200,
      direct,
    );

    const result = await executeCreateReportSchedule(args, f.context);

    assertEquals(result.success, false);
    assertStringIncludes(String(result.error), "send_report_now");
  },
);

Deno.test(
  "create_report_schedule needs a group when the client has none",
  async () => {
    const f = executorClient(
      routes({ clients: { id: clientId, whatsapp_group_id: null } }),
      200,
      direct,
    );

    const result = await executeCreateReportSchedule(args, f.context);

    assertEquals(result.success, false);
  },
);

Deno.test("create_report_schedule runs only from the MCP tools", async () => {
  const f = executorClient([], 200, { surface: "whatsapp" });

  const result = await executeCreateReportSchedule(args, f.context);

  assertEquals(result.success, false);
  assertEquals(f.calls.length, 0);
});

Deno.test("scheduleInput refuses bad days, times and ids", () => {
  assertEquals("error" in scheduleInput({ ...args, day_of_week: 7 }), true);
  assertEquals(
    "error" in
      scheduleInput({ ...args, frequency: "monthly", day_of_month: 29 }),
    true,
  );
  assertEquals("error" in scheduleInput({ ...args, send_time: "9am" }), true);
  assertEquals(
    "error" in scheduleInput({ ...args, whatsapp_group_id: "x" }),
    true,
  );
  assertEquals("error" in scheduleInput({ ...args, client_id: "x" }), true);
});
