import { assertEquals } from "jsr:@std/assert@1";
import { dispatchMeetingSummaryToClaude } from "./claude-route.ts";
import { fakeSupabase } from "../testing/fake-supabase.ts";
import type { DbClient } from "../supabase-clients.ts";

const ARGS = {
  tenantId: "tenant",
  recordingId: "recording",
  recordingInfo: "",
  job: {
    recording_id: "recording",
    target_type: "client" as const,
    target_id: "client",
    target_name: "דנטיק",
    tenant_id: "tenant",
    created_by: null,
    client_id: "client",
    brief_source: "zoom_meeting",
    assign_client_from_summary: false,
  },
};

const SUMMARY_ROUTE = {
  id: "route",
  tenant_id: "tenant",
  purpose: "meeting_summary",
  active: true,
  cloud_session_id: "session_abc",
};

Deno.test("an org without a summary route is not configured", async () => {
  const sb = fakeSupabase({ carmen_project_routes: [] }) as unknown as DbClient;

  const result = await dispatchMeetingSummaryToClaude(sb, ARGS, {
    CLAUDE_SESSION_WORKER: "1",
  });

  assertEquals(result, { ok: false, reason: "not_configured" });
});

Deno.test(
  "without the claude-session worker the route is not used",
  async () => {
    const sb = fakeSupabase({
      carmen_project_routes: [SUMMARY_ROUTE],
    }) as unknown as DbClient;

    const result = await dispatchMeetingSummaryToClaude(sb, ARGS, {});

    assertEquals(result, { ok: false, reason: "not_configured" });
  },
);

Deno.test("a failed route lookup never falls back to a model", async () => {
  const sb = fakeSupabase(
    { carmen_project_routes: [SUMMARY_ROUTE] },
    { failing: { carmen_project_routes: "down" } },
  ) as unknown as DbClient;

  const result = await dispatchMeetingSummaryToClaude(sb, ARGS, {
    CLAUDE_SESSION_WORKER: "1",
  });

  assertEquals(!result.ok && result.reason, "thread_failed");
});

Deno.test("a route whose hand-off fails is thread_failed", async () => {
  const sb = fakeSupabase(
    { carmen_project_routes: [SUMMARY_ROUTE] },
    { failing: { ai_conversations: "down" } },
  ) as unknown as DbClient;

  const result = await dispatchMeetingSummaryToClaude(sb, ARGS, {
    CLAUDE_SESSION_WORKER: "1",
  });

  assertEquals(result.ok, false);
  assertEquals(!result.ok && result.reason, "thread_failed");
});
