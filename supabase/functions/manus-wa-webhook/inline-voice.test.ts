import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../_shared/wa-media/archive.test-fixture.ts";
import {
  inlineAudio,
  keepInlineVoice,
  withoutInlineAudio,
} from "./inline-voice.ts";

const TENANT = "11111111-1111-1111-1111-111111111111";
const voice = {
  messageId: "A5810F",
  hasMedia: true,
  mediaType: "audio",
  media: {
    mimetype: "audio/ogg; codecs=opus",
    ptt: true,
    seconds: 7,
    base64: "AQID",
  },
};

Deno.test("inlineAudio decodes the voice note's bytes and type", () => {
  const audio = inlineAudio(voice);
  assertEquals(audio?.mime, "audio/ogg");
  assertEquals(Array.from(audio?.bytes ?? []), [1, 2, 3]);
});

Deno.test("inlineAudio ignores payloads without audio bytes", () => {
  assertEquals(inlineAudio({ hasMedia: true }), null);
  assertEquals(
    inlineAudio({ media: { mimetype: "audio/ogg", error: "x" } }),
    null,
  );
  assertEquals(
    inlineAudio({ media: { mimetype: "image/png", base64: "AQID" } }),
    null,
  );
  assertEquals(
    inlineAudio({ media: { mimetype: "audio/ogg", base64: "@@@" } }),
    null,
  );
  assertEquals(inlineAudio(null), null);
});

Deno.test("withoutInlineAudio keeps the payload but not the bytes", () => {
  const stored = withoutInlineAudio(voice);
  assertEquals(stored.media, {
    mimetype: "audio/ogg; codecs=opus",
    ptt: true,
    seconds: 7,
    inline: true,
  });
  assertEquals(stored.messageId, "A5810F");
  assertEquals(voice.media.base64, "AQID");
  const plain = { hasMedia: false };
  assertEquals(withoutInlineAudio(plain), plain);
});

Deno.test(
  "keepInlineVoice stores the audio for the saved message",
  async () => {
    const db = fakeDb({});
    await keepInlineVoice(db.sb, TENANT, "m-1", inlineAudio(voice));
    assertEquals(
      Array.from(db.files[`wa-media/${TENANT}/m-1.ogg`] ?? []),
      [1, 2, 3],
    );
    assertEquals(db.tables.wa_message_media, [
      {
        tenant_id: TENANT,
        message_id: "m-1",
        bucket_path: `${TENANT}/m-1.ogg`,
        mime_type: "audio/ogg",
        file_size: 3,
      },
    ]);
  },
);

Deno.test(
  "keepInlineVoice does nothing without audio or a message",
  async () => {
    const db = fakeDb({});
    await keepInlineVoice(db.sb, TENANT, "m-1", null);
    await keepInlineVoice(db.sb, TENANT, null, inlineAudio(voice));
    assertEquals(Object.keys(db.files), []);
  },
);
