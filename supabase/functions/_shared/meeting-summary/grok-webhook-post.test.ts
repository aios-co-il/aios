import { assertEquals } from "jsr:@std/assert@1";
import { postMeetingSummaryGrokWebhook } from "./grok-webhook-post.ts";

Deno.test("postMeetingSummaryGrokWebhook sends Bearer auth", async () => {
  let auth = "";
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url, init) => {
    auth = String(
      new Headers(init?.headers as HeadersInit).get("Authorization"),
    );
    return new Response(JSON.stringify({ id: "run-1" }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await postMeetingSummaryGrokWebhook({
      url: "https://api2.cursor.sh/automations/webhook/test",
      auth: { mode: "bearer", secret: "sekrit" },
      body: {
        kind: "meeting_summary",
        job_id: "j",
        tenant_id: "t",
        recording_id: "r",
        job_token: "tok",
        transcript: "hi",
        transcript_via_rpc: false,
        summary_job: {},
        meeting: {},
        title_format: "",
        template_sections: "",
        clients: [],
        team_members: [],
      },
    });
    assertEquals(auth, "Bearer sekrit");
    assertEquals(result.id, "run-1");
  } finally {
    globalThis.fetch = original;
  }
});
