import { assertEquals } from "jsr:@std/assert@1";
import { createProjectReplyHandler } from "./handler.ts";
import { spokenText, withSpokenAnswer } from "./spoken-answer.ts";
import {
  CHAT,
  fakeDb,
  fakeStore,
  post,
  REQUEST_ID,
  requestRow,
  SECRET,
} from "./handler.test-fixture.ts";

/** The handler with a recording speaker and voice sender. */
function spokenHandler(audio: Uint8Array | null, row = requestRow(CHAT)) {
  const { db } = fakeDb(row);
  const { store, uploads } = fakeStore();
  const spoken: Array<string> = [];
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
      return Promise.resolve(true);
    },
    speak: (text) => {
      spoken.push(text);
      return Promise.resolve(audio);
    },
    logger: { error: () => {} },
    fileStore: () => store,
  });
  return { handle, spoken, sends, voices, uploads };
}

Deno.test("carmen-project-reply spoken answers", async (t) => {
  const ogg = new Uint8Array([79, 103, 103, 83]);

  await t.step(
    "voice: true speaks the text and sends it as a voice note from a private file",
    async () => {
      const { handle, spoken, sends, voices, uploads } = spokenHandler(ogg);

      await handle(
        post({ request_id: REQUEST_ID, content: "*בוקר טוב*", voice: true }),
      );

      assertEquals(spoken, ["בוקר טוב"]);
      assertEquals(uploads[0].mime, "audio/ogg");
      assertEquals(uploads[0].path.startsWith("project-files/tenant/"), true);
      assertEquals(voices, [`https://signed/${uploads[0].path}`]);
      assertEquals(sends, ["🧭 *PA*\n*בוקר טוב*"]);
    },
  );

  await t.step("without voice nothing is spoken", async () => {
    const { handle, spoken, voices } = spokenHandler(ogg);

    await handle(post({ request_id: REQUEST_ID, content: "שלום" }));

    assertEquals(spoken, []);
    assertEquals(voices, []);
  });

  await t.step(
    "a voice-note request is answered by voice unless the project says false",
    async () => {
      const voiceNoteRow = requestRow({
        ...CHAT,
        voice_note: true,
      } as typeof CHAT);
      const unsaid = spokenHandler(ogg, voiceNoteRow);
      const written = spokenHandler(ogg, voiceNoteRow);

      await unsaid.handle(post({ request_id: REQUEST_ID, content: "שלום" }));
      await written.handle(
        post({ request_id: REQUEST_ID, content: "שלום", voice: false }),
      );

      assertEquals(unsaid.spoken, ["שלום"]);
      assertEquals(unsaid.sends, ["🧭 *PA*\nשלום"]);
      assertEquals(written.spoken, []);
      assertEquals(written.voices, []);
    },
  );

  await t.step("failed speech still sends the text", async () => {
    const { handle, sends, voices } = spokenHandler(null);

    await handle(
      post({ request_id: REQUEST_ID, content: "שלום", voice: true }),
    );

    assertEquals(voices, []);
    assertEquals(sends, ["🧭 *PA*\nשלום"]);
  });

  await t.step(
    "a long answer is cut at a sentence end and says the rest is written",
    () => {
      const content = `${"משפט קצר. ".repeat(450)}השורה האחרונה`;

      const spoken = spokenText(content);

      assertEquals(spoken.length <= 3_800 + 30, true);
      assertEquals(spoken.endsWith(".\nההמשך בהודעה הכתובה."), true);
      assertEquals(spoken.includes("השורה האחרונה"), false);
    },
  );

  await t.step(
    "speech past the deadline is aborted and the files go on without it",
    async () => {
      const { store, uploads } = fakeStore();
      let aborted = false;

      const files = await withSpokenAnswer(
        [],
        { voice: true, content: "שלום", tenantId: "tenant" },
        (_text, signal) =>
          new Promise((resolve) => {
            signal.addEventListener("abort", () => {
              aborted = true;
              resolve(null);
            });
          }),
        store,
        { error: () => {} },
        10,
      );

      assertEquals(aborted, true);
      assertEquals(files, []);
      assertEquals(uploads, []);
    },
  );

  await t.step("links and marks are not read aloud", () => {
    assertEquals(spokenText("ראה _כאן_ https://x.co/a ותודה"), "ראה כאן ותודה");
  });

  await t.step(
    "list bullets and numbers drop, and each line ends as a sentence",
    () => {
      assertEquals(
        spokenText(
          "*שלושה דברים:*\n\n• לידים חדשים\n- פגישה מחר\n2. עוד משהו!\nסוף",
        ),
        "שלושה דברים:\nלידים חדשים.\nפגישה מחר.\nעוד משהו!\nסוף",
      );
      assertEquals(spokenText("ראשון\r\nשני"), "ראשון.\nשני");
    },
  );
});
