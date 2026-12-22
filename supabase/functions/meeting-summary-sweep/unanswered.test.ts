import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { markUnanswered } from "./unanswered.ts";
import { executorClient } from "../run-ai-agent/executors/executor-client.test-fixture.ts";

const JOB = {
  purpose: "meeting_summary",
  recording_id: "rec-1",
  target_type: "client",
  target_id: "client-1",
  target_name: "לקוח",
  tenant_id: "t1",
};

Deno.test(
  "an unanswered request only marks its own tenant's recording",
  async () => {
    const f = executorClient([null]);

    await markUnanswered(f.context.supabase, {
      id: "request",
      tenant_id: "t1",
      created_at: "2026-12-22T08:00:00.123456+00:00",
      summary_job: JOB,
    });

    assertEquals(f.calls.length, 1);
    assertEquals(f.calls[0].method, "PATCH");
    const query = new URL(f.calls[0].url).searchParams;
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.get("id"), "eq.rec-1");
    // Dated by the request, and only while no summary was saved after it.
    assertEquals(
      query.get("or"),
      '(summary_generated_at.is.null,summary_generated_at.lt."2026-12-22T08:00:00.123456+00:00")',
    );
    assertEquals(
      (f.calls[0].body as Record<string, unknown>).summary_failed_at,
      "2026-12-22T08:00:00.123456+00:00",
    );
    assertEquals(Object.keys(f.calls[0].body as object).sort(), [
      "summary_error",
      "summary_failed_at",
    ]);
  },
);

Deno.test("a request without a usable job marks nothing", async () => {
  const f = executorClient([]);
  await assertRejects(() =>
    markUnanswered(f.context.supabase, {
      id: "request",
      tenant_id: "t1",
      created_at: "2026-12-22T08:00:00+00:00",
      summary_job: {},
    }),
  );
  assertEquals(f.calls.length, 0);
});
