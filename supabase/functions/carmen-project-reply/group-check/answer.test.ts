import { assertEquals } from "jsr:@std/assert@1";
import { createProjectReplyHandler } from "../handler.ts";
import {
  fakeStore,
  post,
  REQUEST_ID,
  SECRET,
} from "../handler.test-fixture.ts";
import { fakeGroupDb, GROUP } from "./group-db.test-fixture.ts";

/** Posts an answer and returns where it went. */
async function answer(
  content: string,
  allowed: boolean,
  files: Array<string> = [],
) {
  const { sb, inserts } = fakeGroupDb();
  const sends: Array<{ chat: string; text: string }> = [];
  let judged = 0;
  const handle = createProjectReplyHandler({
    bearerSecret: SECRET,
    serviceRoleKey: null,
    createSupabase: () => sb,
    sendWhatsApp: (_sb, target, text) => {
      sends.push({ chat: target.chat_id, text });
      return Promise.resolve(true);
    },
    logger: { error: () => {} },
    fileStore: () => fakeStore().store,
    fetcher: () =>
      Promise.resolve(
        new Response(new Uint8Array([137, 80, 78, 71]), {
          headers: { "content-type": "image/png" },
        }),
      ),
    claim: () => Promise.resolve(true),
    judge: () => {
      judged += 1;
      return Promise.resolve(allowed);
    },
  });
  const res = await handle(post({ request_id: REQUEST_ID, content, files }));
  const notes = inserts.filter((i) => i.table === "ai_conversation_messages");
  return {
    body: await res.json(),
    groupSends: sends.filter((s) => s.chat === GROUP),
    notes,
    judged,
  };
}

Deno.test("a project's answer to a group's work", async (t) => {
  await t.step("reaches the group when nothing in it is private", async () => {
    const { body, groupSends, judged } = await answer("תיקנתי, עובד שוב", true);
    assertEquals(body.whatsapp, "sent");
    assertEquals(groupSends.length, 1);
    assertEquals(judged, 1);
  });

  await t.step("stays out when the judge does not allow it", async () => {
    const { body, groupSends, notes } = await answer("משהו אישי", false);
    assertEquals(body.whatsapp, "withheld");
    assertEquals(groupSends, []);
    assertEquals(notes.length, 2);
  });

  await t.step(
    "stays out for a private detail, without asking the judge",
    async () => {
      const { body, groupSends, judged } = await answer(
        "כמו אצל Beta Fitness",
        true,
      );
      assertEquals(
        [body.whatsapp, groupSends.length, judged],
        ["withheld", 0, 0],
      );
    },
  );

  await t.step("stays out when it has a file", async () => {
    const { body, groupSends } = await answer("מצורף", true, [
      "https://x.test/a.png",
    ]);
    assertEquals([body.whatsapp, groupSends.length], ["withheld", 0]);
  });
});
