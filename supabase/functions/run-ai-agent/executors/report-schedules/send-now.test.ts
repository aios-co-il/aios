import { assertEquals } from "jsr:@std/assert@1";
import { executeSendReportNow } from "./send-now.ts";
import { executorClient } from "../executor-client.test-fixture.ts";

const scheduleId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const direct = { surface: "agent_direct" };

Deno.test(
  "send_report_now makes an enabled, idle schedule of the tenant due now",
  async () => {
    const f = executorClient(
      [{ id: scheduleId, client_id: "c1", channels: ["whatsapp"] }],
      200,
      direct,
    );

    const result = await executeSendReportNow(
      { schedule_id: scheduleId },
      f.context,
    );

    assertEquals(result.success, true);
    assertEquals(f.calls.length, 1);
    assertEquals(f.calls[0].method, "PATCH");
    const query = new URL(f.calls[0].url).searchParams;
    assertEquals(query.get("id"), `eq.${scheduleId}`);
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.get("enabled"), "eq.true");
    assertEquals(query.get("locked_at"), "is.null");
    assertEquals(Object.keys(f.calls[0].body as object), ["next_run_at"]);
  },
);

Deno.test(
  "send_report_now refuses a schedule that is off, running or not the tenant's",
  async () => {
    const f = executorClient([null], 200, direct);

    const result = await executeSendReportNow(
      { schedule_id: scheduleId },
      f.context,
    );

    assertEquals(result.success, false);
  },
);

Deno.test("send_report_now runs only from the MCP tools", async () => {
  const f = executorClient([], 200, { surface: "whatsapp" });

  const result = await executeSendReportNow(
    { schedule_id: scheduleId },
    f.context,
  );

  assertEquals(result.success, false);
  assertEquals(f.calls.length, 0);
});

Deno.test(
  "send_report_now refuses a malformed id without a query",
  async () => {
    const f = executorClient([], 200, direct);

    const result = await executeSendReportNow({ schedule_id: "x" }, f.context);

    assertEquals(result.success, false);
    assertEquals(f.calls.length, 0);
  },
);
