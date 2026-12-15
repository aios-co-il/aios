import { assertEquals } from "jsr:@std/assert@1";
import { createProjectReplyHandler } from "./handler.ts";
import {
  CHAT,
  fakeDb,
  fakeStore,
  post,
  REQUEST_ID,
  requestRow,
  SECRET,
} from "./handler.test-fixture.ts";

/** The handler with an ogg file served at any address and a recording voice sender. */
function voiceHandler(voiceOk: boolean) {
  const { db } = fakeDb(requestRow(CHAT));
  const { store, uploads } = fakeStore();
  const signed: Array<number> = [];
  const sends: Array<string> = [];
  const voices: Array<string> = [];
  const handle = createProjectReplyHandler({
    bearerSecret: SECRET,
    serviceRoleKey: "service-key",
    createSupabase: () => db,
    sendWhatsApp: (_sb, _target, text) => {
      sends.push(text);
      return Promise.resolve(true);
    },
    sendWhatsAppVoice: (_sb, _target, url) => {
      voices.push(url);
      return Promise.resolve(voiceOk);
    },
    logger: { error: () => {} },
    fileStore: () => ({
      ...store,
      sign: (path, seconds) => {
        signed.push(seconds);
        return Promise.resolve(`https://signed/${path}`);
      },
    }),
    fetcher: () =>
      Promise.resolve(
        new Response(new Uint8Array([79, 103, 103, 83]), {
          headers: { "content-type": "audio/ogg" },
        }),
      ),
  });
  return { handle, sends, voices, uploads, signed };
}

Deno.test("carmen-project-reply voice notes (aios#1671)", async (t) => {
  const body = {
    request_id: REQUEST_ID,
    content: "הקלטתי לך",
    files: ["https://files.example.com/answer.ogg"],
  };

  await t.step(
    "sends an ogg answer as a voice note on a short link, without its link in the text",
    async () => {
      const { handle, sends, voices, uploads, signed } = voiceHandler(true);
      await handle(post(body));
      assertEquals(voices, [`https://signed/${uploads[0].path}`]);
      assertEquals(signed.includes(600), true);
      assertEquals(sends, ["🧭 *PA*\nהקלטתי לך"]);
    },
  );

  await t.step(
    "a failed voice note leaves the text alone, no link",
    async () => {
      const { handle, sends } = voiceHandler(false);
      await handle(post(body));
      assertEquals(sends, ["🧭 *PA*\nהקלטתי לך"]);
    },
  );
});

Deno.test("carmen-project-reply sends one answer once", async () => {
  const { db } = fakeDb(requestRow(CHAT));
  const sends: Array<string> = [];
  const seen = new Set<string>();
  const handle = createProjectReplyHandler({
    bearerSecret: SECRET,
    serviceRoleKey: "service-key",
    createSupabase: () => db,
    sendWhatsApp: (_sb, _target, text) => {
      sends.push(text);
      return Promise.resolve(true);
    },
    logger: { error: () => {} },
    claim: (_sb, request, content) => {
      const key = `${request.id}:${content}`;
      const fresh = !seen.has(key);
      seen.add(key);
      return Promise.resolve(fresh);
    },
  });
  const body = { request_id: REQUEST_ID, content: "תשובה" };
  await handle(post(body));
  const again = await (await handle(post(body))).json();
  assertEquals(sends.length, 1);
  assertEquals(again.duplicate, true);
});
