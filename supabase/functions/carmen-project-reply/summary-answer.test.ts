import { assertEquals } from "jsr:@std/assert@1";
import { createProjectReplyHandler } from "./handler.ts";
import {
  fakeDb,
  fakeStore,
  post,
  REQUEST_ID,
  requestRow,
  SECRET,
} from "./handler.test-fixture.ts";

/** Answers a summary request whose job is the given metadata. */
async function answerSummary(summaryJob: unknown) {
  const { db, calls } = fakeDb({
    ...requestRow(null),
    kind: "meeting_summary",
    summary_job: summaryJob,
  });
  const sends: Array<string> = [];
  const handle = createProjectReplyHandler({
    bearerSecret: SECRET,
    serviceRoleKey: "service-key",
    createSupabase: () => db,
    sendWhatsApp: (_sb, _target, text) => {
      sends.push(text);
      return Promise.resolve(true);
    },
    logger: { error: () => {} },
    fileStore: () => fakeStore().store,
  });

  const res = await handle(
    post({ request_id: REQUEST_ID, content: "## סיכום" }),
  );

  return {
    body: await res.json(),
    sends,
    writes: calls.filter((call) => call.op !== "select"),
  };
}

Deno.test(
  "a summary request with no usable job sends nothing to a chat",
  async () => {
    const { body, sends, writes } = await answerSummary({
      purpose: "meeting_summary",
    });
    assertEquals(body, { ok: false, saved: false });
    assertEquals(sends, []);
    assertEquals(writes, []);
  },
);

Deno.test(
  "a summary job naming another tenant than its request is never saved",
  async () => {
    const { body, sends, writes } = await answerSummary({
      purpose: "meeting_summary",
      recording_id: "recording",
      target_type: "client",
      target_id: "client-1",
      target_name: "לקוח",
      tenant_id: "other-tenant",
    });
    assertEquals(body, { ok: false, saved: false });
    assertEquals(sends, []);
    assertEquals(writes, []);
  },
);
