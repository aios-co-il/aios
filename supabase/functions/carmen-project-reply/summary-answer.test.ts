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

Deno.test(
  "a summary request with no usable job sends nothing to a chat",
  async () => {
    const { db, calls } = fakeDb({
      ...requestRow(null),
      kind: "meeting_summary",
      summary_job: { purpose: "meeting_summary" },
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

    assertEquals(await res.json(), { ok: false, saved: false });
    assertEquals(sends, []);
    assertEquals(
      calls.filter((call) => call.op !== "select"),
      [],
    );
  },
);
