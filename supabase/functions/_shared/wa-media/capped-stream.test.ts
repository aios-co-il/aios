// aios#2748: a WhatsApp file near the 50 MB limit used to be held twice in memory before its
// upload, which killed the worker (546) and lost the file.
import { assertEquals } from "jsr:@std/assert@1";
import { archiveMessageMedia } from "./archive.ts";
import { fakeDb } from "./archive.test-fixture.ts";
import { MAX_WA_MEDIA_BYTES } from "./media-type.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const MESSAGE = "33333333-3333-4333-8333-333333333333";
const FILE_URL =
  "https://do-media-7107.fra1.digitaloceanspaces.com/7107123456/a.pdf";
const MB = 1024 * 1024;

/** The tenant's message carrying the document at `FILE_URL`. */
const message = {
  id: MESSAGE,
  tenant_id: TENANT,
  provider: "green_api",
  integration_id: null,
  raw_provider_data: {
    instanceData: { idInstance: 7107123456 },
    messageData: { fileMessageData: { downloadUrl: FILE_URL } },
  },
};

/** A download of `megabytes` 1 MB chunks, made only as they are read; `breaks` ends it in an error. */
function download(megabytes: number, breaks = false, declared?: number) {
  const seen = { read: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (seen.read < megabytes) {
          seen.read++;
          controller.enqueue(new Uint8Array(MB));
        } else if (breaks) {
          controller.error(new Error("connection reset"));
        } else {
          controller.close();
        }
      },
      cancel() {
        seen.cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  const headers = new Headers({ "content-type": "application/pdf" });
  if (declared !== undefined) {
    headers.set("content-length", String(declared));
  }
  return {
    seen,
    fetcher: () => Promise.resolve(new Response(body, { headers })),
  };
}

/** The refusal of a file, with what the database and bucket hold afterwards. */
async function refusalOf(source: ReturnType<typeof download>) {
  const db = fakeDb({ chat_messages: [message] });
  const result = await archiveMessageMedia(
    db.sb,
    TENANT,
    MESSAGE,
    source.fetcher,
  );
  return {
    result,
    files: Object.keys(db.files).length,
    rows: db.tables.wa_message_media?.length ?? 0,
  };
}

Deno.test("archiveMessageMedia and large files", async (t) => {
  await t.step(
    "a file at the limit is passed on while it downloads",
    async () => {
      const source = download(MAX_WA_MEDIA_BYTES / MB);
      let readBeforeUpload = -1;
      const db = fakeDb({ chat_messages: [message] }, undefined, () => {
        readBeforeUpload = source.seen.read;
      });

      const result = await archiveMessageMedia(
        db.sb,
        TENANT,
        MESSAGE,
        source.fetcher,
      );

      const path = `${TENANT}/${MESSAGE}.pdf`;
      assertEquals(readBeforeUpload, 0);
      assertEquals(result, {
        ok: true,
        media: { path, mime: "application/pdf", size: MAX_WA_MEDIA_BYTES },
      });
      assertEquals(db.files[`wa-media/${path}`].length, MAX_WA_MEDIA_BYTES);
      assertEquals(
        db.tables.wa_message_media?.[0].file_size,
        MAX_WA_MEDIA_BYTES,
      );
    },
  );

  await t.step(
    "a file that turns out over the limit is cut off, with no row",
    async () => {
      const source = download(80);

      assertEquals(await refusalOf(source), {
        result: { ok: false, refusal: "too_large" },
        files: 0,
        rows: 0,
      });
      assertEquals(source.seen, { read: 51, cancelled: true });
    },
  );

  await t.step(
    "a file declared over the limit is never downloaded",
    async () => {
      const source = download(51, false, 51 * MB);

      assertEquals((await refusalOf(source)).result, {
        ok: false,
        refusal: "too_large",
      });
      assertEquals(source.seen.read, 0);
    },
  );

  await t.step("a download that breaks midway keeps nothing", async () => {
    assertEquals(await refusalOf(download(3, true)), {
      result: { ok: false, refusal: "download_failed" },
      files: 0,
      rows: 0,
    });
  });

  await t.step("an upload Storage refuses ends the download", async () => {
    const source = download(50);
    const db = fakeDb({ chat_messages: [message] });
    db.sb.storage.from = () =>
      ({
        upload: () =>
          Promise.resolve({ data: null, error: { message: "refused" } }),
      }) as unknown as ReturnType<typeof db.sb.storage.from>;

    assertEquals(
      await archiveMessageMedia(db.sb, TENANT, MESSAGE, source.fetcher),
      { ok: false, refusal: "store_failed" },
    );
    assertEquals(source.seen, { read: 0, cancelled: true });
  });
});
