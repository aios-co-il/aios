import { assertEquals } from "jsr:@std/assert@1";
import type { Fetcher } from "../carmen/whatsapp-picture/fetch.ts";
import { archiveMessageMedia } from "./archive.ts";
import { fakeDb } from "./archive.test-fixture.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const MESSAGE = "33333333-3333-4333-8333-333333333333";
const GREEN_URL =
  "https://do-media-7107.fra1.digitaloceanspaces.com/7107123456/a.jpg";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

/** A Green API message of the tenant carrying a picture. */
function greenMessage(url: string, instance = 7107123456) {
  return {
    id: MESSAGE,
    tenant_id: TENANT,
    provider: "green_api",
    integration_id: null,
    raw_provider_data: {
      instanceData: { idInstance: instance },
      messageData: { fileMessageData: { downloadUrl: url } },
    },
  };
}

/** A fetch that serves `bytes` at `url` only, counting calls. */
function serving(url: string, bytes: Uint8Array, type: string) {
  const calls: Array<string> = [];
  /** Serves only `url`. */
  function fetcher(target: string): Promise<Response> {
    calls.push(target);
    return target === url
      ? Promise.resolve(
          new Response(bytes, { headers: { "content-type": type } }),
        )
      : Promise.reject(new Error("unreachable"));
  }
  return { fetcher: fetcher satisfies Fetcher, calls };
}

Deno.test("archiveMessageMedia", async (t) => {
  await t.step(
    "downloads a Green API file once, keeps it under the tenant, then reuses it",
    async () => {
      const db = fakeDb({ chat_messages: [greenMessage(GREEN_URL)] });
      const { fetcher, calls } = serving(GREEN_URL, JPEG, "image/jpeg");

      const first = await archiveMessageMedia(db.sb, TENANT, MESSAGE, fetcher);
      const second = await archiveMessageMedia(db.sb, TENANT, MESSAGE, fetcher);

      const media = {
        path: `${TENANT}/${MESSAGE}.jpg`,
        mime: "image/jpeg",
        size: 4,
      };
      assertEquals(first, { ok: true, media, bytes: JPEG });
      assertEquals(second, { ok: true, media });
      assertEquals(calls.length, 1);
      assertEquals(db.files[`wa-media/${TENANT}/${MESSAGE}.jpg`], JPEG);
    },
  );

  await t.step(
    "refuses an address outside the line's own media folder",
    async () => {
      const foreign =
        "https://do-media-7107.fra1.digitaloceanspaces.com/7107999999/a.jpg";
      const db = fakeDb({ chat_messages: [greenMessage(foreign)] });
      const { fetcher, calls } = serving(foreign, JPEG, "image/jpeg");

      const result = await archiveMessageMedia(db.sb, TENANT, MESSAGE, fetcher);

      assertEquals(result, { ok: false, refusal: "host_not_allowed" });
      assertEquals(calls.length, 0);
    },
  );

  await t.step("does not read another tenant's message", async () => {
    const db = fakeDb({ chat_messages: [greenMessage(GREEN_URL)] });

    const result = await archiveMessageMedia(
      db.sb,
      "22222222-2222-4222-8222-222222222222",
      MESSAGE,
    );

    assertEquals(result, { ok: false, refusal: "message_not_found" });
  });

  await t.step(
    "lends a Manus line's key only for the tenant's own or shared line",
    async () => {
      const manusUrl =
        "https://whatsappgw-pzpyrrww.manus.space/api/v1/media/abc";
      const lineId = "44444444-4444-4444-8444-444444444444";
      const manusMessage = {
        id: MESSAGE,
        tenant_id: TENANT,
        provider: "manus_wa",
        integration_id: lineId,
        raw_provider_data: { message: { imageMessage: { url: manusUrl } } },
      };
      const keys: Array<string | null> = [];
      /** Serves the picture and records the key it was asked with. */
      function fetcher(_url: string, init: RequestInit): Promise<Response> {
        keys.push(new Headers(init.headers).get("X-Api-Key"));
        return Promise.resolve(
          new Response(JPEG, { headers: { "content-type": "image/jpeg" } }),
        );
      }

      for (const owner of [TENANT, "22222222-2222-4222-8222-222222222222"]) {
        const db = fakeDb({
          chat_messages: [manusMessage],
          tenant_integrations: [
            { id: lineId, tenant_id: owner, api_key: "line-key" },
          ],
        });
        await archiveMessageMedia(db.sb, TENANT, MESSAGE, fetcher);
      }

      assertEquals(keys, ["line-key", null]);
    },
  );

  await t.step(
    "a file on a storage server numbered unlike the instance is kept",
    async () => {
      const url =
        "https://do-media-7107.fra1.digitaloceanspaces.com/7103123456/a.pdf";
      const db = fakeDb({ chat_messages: [greenMessage(url, 7103123456)] });
      const { fetcher } = serving(url, JPEG, "application/pdf");

      const result = await archiveMessageMedia(db.sb, TENANT, MESSAGE, fetcher);

      assertEquals(result.ok, true);
    },
  );
});
