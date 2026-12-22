import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../_shared/wa-media/archive.test-fixture.ts";
import {
  inlineAudio,
  inlineMedia,
  keepInlineMedia,
  mediaMessageText,
  withoutInlineMedia,
} from "./inline-media.ts";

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

Deno.test("withoutInlineMedia keeps the payload but not the bytes", () => {
  const stored = withoutInlineMedia(voice);
  assertEquals(stored.media, {
    mimetype: "audio/ogg; codecs=opus",
    ptt: true,
    seconds: 7,
    inline: true,
  });
  assertEquals(stored.messageId, "A5810F");
  assertEquals(voice.media.base64, "AQID");
  const plain = { hasMedia: false };
  assertEquals(withoutInlineMedia(plain), plain);
});

Deno.test(
  "keepInlineMedia stores the audio for the saved message",
  async () => {
    const db = fakeDb({});
    await keepInlineMedia(db.sb, TENANT, "m-1", inlineAudio(voice));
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
  "keepInlineMedia does nothing without audio or a message",
  async () => {
    const db = fakeDb({});
    await keepInlineMedia(db.sb, TENANT, "m-1", null);
    await keepInlineMedia(db.sb, TENANT, null, inlineAudio(voice));
    assertEquals(Object.keys(db.files), []);
  },
);

const picture = {
  hasMedia: true,
  mediaType: "image",
  body: "",
  media: { kind: "image", mimetype: "image/jpeg", base64: "AQID" },
};

Deno.test("inlineMedia decodes any file, inlineAudio only audio", () => {
  assertEquals(inlineMedia(picture)?.mime, "image/jpeg");
  assertEquals(Array.from(inlineMedia(picture)?.bytes ?? []), [1, 2, 3]);
  assertEquals(inlineAudio(picture), null);
  assertEquals(
    inlineMedia({ media: { base64: "AQID" } })?.mime,
    "application/octet-stream",
  );
});

Deno.test("keepInlineMedia stores a picture under its own type", async () => {
  const db = fakeDb({});
  await keepInlineMedia(db.sb, TENANT, "m-2", inlineMedia(picture));
  assertEquals(
    Array.from(db.files[`wa-media/${TENANT}/m-2.jpg`] ?? []),
    [1, 2, 3],
  );
});

Deno.test("mediaMessageText labels the file our gateway sent", () => {
  assertEquals(mediaMessageText(picture, ""), "📷 [תמונה]");
  assertEquals(mediaMessageText(picture, "[מדיה]"), "📷 [תמונה]");
  assertEquals(
    mediaMessageText(picture, " כרמן מה יש בתמונה? "),
    "📷 [תמונה] כרמן מה יש בתמונה?",
  );
  const doc = {
    mediaType: "document",
    media: { kind: "document", fileName: "quote.pdf", base64: "AQID" },
  };
  assertEquals(mediaMessageText(doc, "quote.pdf"), "📎 [קובץ: quote.pdf]");
  assertEquals(
    mediaMessageText(doc, "the quote"),
    "📎 [קובץ: quote.pdf] the quote",
  );
  assertEquals(
    mediaMessageText({ mediaType: "video", media: { error: "too_large" } }, ""),
    "🎬 [סרטון] · גדול מדי, לא נשמר",
  );
  assertEquals(mediaMessageText({ mediaType: "sticker" }, null), "[מדבקה]");
});

Deno.test(
  "mediaMessageText leaves voice notes and plain messages alone",
  () => {
    assertEquals(mediaMessageText({ body: " hi " }, " hi "), "hi");
    assertEquals(mediaMessageText(voice, "🎤 שלום"), "🎤 שלום");
    assertEquals(mediaMessageText({ hasMedia: true }, "[מדיה]"), "[מדיה]");
    assertEquals(mediaMessageText(null, undefined), "");
  },
);

Deno.test("withoutInlineMedia also strips the copy wrapped in data", () => {
  const stored = withoutInlineMedia({
    media: { mimetype: "image/jpeg", base64: "AQID" },
    data: { media: { mimetype: "image/jpeg", base64: "AQID" } },
  });
  assertEquals(JSON.stringify(stored).includes("AQID"), false);
  assertEquals((stored.data.media as Record<string, unknown>).inline, true);
});
