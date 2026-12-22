import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { executeCreateMeetingSummaryLink } from "./create-meeting-summary-link.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

const recordingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const direct = { surface: "agent_direct" };

Deno.test(
  "create_meeting_summary_link opens the tenant's link and drafts it",
  async () => {
    const f = executorClient(
      [
        {
          id: recordingId,
          meeting_topic: "דנטיק | קמפיין",
          start_time: "2026-12-21T09:00:00Z",
          client_id: "c1",
          summary_md: "## סיכום",
        },
        null,
        { share_token: "tok", is_active: true, include_transcript: false },
      ],
      200,
      direct,
    );

    const result = await executeCreateMeetingSummaryLink(
      { recording_id: recordingId },
      f.context,
    );

    assertEquals(result.success, true);
    assertEquals(result.link, "https://aios.co.il/shared/summary/tok");
    assertStringIncludes(String(result.draft), "דנטיק | קמפיין");
    const recording = new URL(f.calls[0].url).searchParams;
    assertEquals(recording.get("tenant_id"), "eq.t1");
    assertEquals(
      new URL(f.calls[1].url).searchParams.get("tenant_id"),
      "eq.t1",
    );
    assertEquals(f.calls[2].body, {
      tenant_id: "t1",
      recording_id: recordingId,
    });
    assertEquals(f.calls.length, 3);
  },
);

Deno.test(
  "create_meeting_summary_link leaves a link that was turned off alone",
  async () => {
    const f = executorClient(
      [
        { id: recordingId, summary_md: "## סיכום" },
        { share_token: "old", is_active: false, include_transcript: true },
      ],
      200,
      direct,
    );
    const result = await executeCreateMeetingSummaryLink(
      { recording_id: recordingId },
      f.context,
    );
    assertEquals(result.success, false);
    assertEquals(JSON.stringify(result).includes("old"), false);
    assertEquals(f.calls.length, 2);
  },
);

Deno.test(
  "create_meeting_summary_link opens nothing for a meeting without a summary",
  async () => {
    for (const row of [null, { id: recordingId, summary_md: null }]) {
      const f = executorClient([row], 200, direct);
      const result = await executeCreateMeetingSummaryLink(
        { recording_id: recordingId },
        f.context,
      );
      assertEquals(result.success, false);
      assertEquals(f.calls.length, 1);
    }
  },
);

Deno.test(
  "create_meeting_summary_link lists one row per meeting, newest first",
  async () => {
    const row = { meeting_topic: "x", start_time: null, client_id: null };
    const f = executorClient(
      [
        [
          { ...row, id: "r1", meeting_id: "m1" },
          { ...row, id: "r2", meeting_id: "m1" },
          { ...row, id: "r3", meeting_id: "m2" },
        ],
      ],
      200,
      direct,
    );

    const result = await executeCreateMeetingSummaryLink(
      { search: "קמפיין" },
      f.context,
    );

    assertEquals(
      result.meetings?.map((meeting) => meeting.recording_id),
      ["r1", "r3"],
    );
    const query = new URL(f.calls[0].url).searchParams;
    assertEquals(query.get("tenant_id"), "eq.t1");
    assertEquals(query.get("summary_md"), "not.is.null");
  },
);

Deno.test(
  "create_meeting_summary_link runs only from the MCP tools",
  async () => {
    const f = executorClient([], 200, { surface: "whatsapp" });
    const result = await executeCreateMeetingSummaryLink(
      { recording_id: recordingId },
      f.context,
    );
    assertEquals(result.success, false);
    assertEquals(f.calls.length, 0);
  },
);
