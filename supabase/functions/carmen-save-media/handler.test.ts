import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../_shared/wa-media/archive.test-fixture.ts";
import { handleSaveMedia } from "./handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const MESSAGE = "33333333-3333-4333-8333-333333333333";
const GREEN_URL =
  "https://do-media-7107.fra1.digitaloceanspaces.com/7107123456/a.jpg";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
const SERVICE_KEY = "service-key";

/** An unsigned JWT with this role claim; the gateway has verified any token that reaches us. */
function jwtWithRole(role: string): string {
  return `${base64Json({ alg: "HS256" })}.${base64Json({ role })}.sig`;
}

/** A JSON value as unpadded base64, a JWT part. */
function base64Json(value: object): string {
  return btoa(JSON.stringify(value)).replace(/=+$/, "");
}

/** A save request with this bearer token. */
function saveRequest(token: string, body: object): Request {
  return new Request(
    "https://api.example.test/functions/v1/carmen-save-media",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
}

/** The tenant's Green API picture message. */
function greenPicture() {
  return {
    id: MESSAGE,
    tenant_id: TENANT,
    provider: "green_api",
    integration_id: null,
    client_id: null,
    lead_id: null,
    message_text: null,
    raw_provider_data: {
      instanceData: { idInstance: 7107123456 },
      messageData: {
        fileMessageData: { downloadUrl: GREEN_URL, caption: "מבצע" },
      },
    },
  };
}

/** Serves the Green API picture only. */
function fetcher(url: string): Promise<Response> {
  return url === GREEN_URL
    ? Promise.resolve(
        new Response(JPEG, { headers: { "content-type": "image/jpeg" } }),
      )
    : Promise.reject(new Error("unreachable"));
}

Deno.test("handleSaveMedia", async (t) => {
  await t.step(
    "refuses a signed-in user or the anon key: the body names the tenant",
    async () => {
      const db = fakeDb({ chat_messages: [greenPicture()] });
      const deps = { sb: db.sb, serviceRoleKeys: [SERVICE_KEY], fetcher };

      for (const role of ["authenticated", "anon"]) {
        const res = await handleSaveMedia(
          saveRequest(jwtWithRole(role), {
            tenant_id: TENANT,
            message_id: MESSAGE,
          }),
          deps,
        );
        assertEquals(res.status, 403);
      }
      assertEquals(db.tables.marketing_media_library ?? [], []);
    },
  );

  await t.step(
    "saves a Green API picture named in fileMessageData",
    async () => {
      const db = fakeDb({ chat_messages: [greenPicture()] });

      const res = await handleSaveMedia(
        saveRequest(SERVICE_KEY, { tenant_id: TENANT, message_id: MESSAGE }),
        { sb: db.sb, serviceRoleKeys: [SERVICE_KEY], fetcher },
      );

      assertEquals(res.status, 200);
      const [row] = db.tables.marketing_media_library;
      assertEquals(row.tenant_id, TENANT);
      assertEquals(row.mime_type, "image/jpeg");
      assertEquals(row.caption, "מבצע");
      assertEquals(row.source_message_id, MESSAGE);
      assertEquals(db.files[`wa-media/${TENANT}/${MESSAGE}.jpg`], JPEG);
    },
  );

  await t.step(
    "an explicit media_url wins and the message lends its details",
    async () => {
      const db = fakeDb({
        chat_messages: [{ ...greenPicture(), client_id: "client-1" }],
      });
      const direct = "https://cdn.example.test/ad.png";
      const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

      const res = await handleSaveMedia(
        saveRequest(SERVICE_KEY, {
          tenant_id: TENANT,
          message_id: MESSAGE,
          media_url: direct,
          mime_type: "image/png",
        }),
        {
          sb: db.sb,
          serviceRoleKeys: [SERVICE_KEY],
          fetcher: (url) =>
            Promise.resolve(
              url === direct
                ? new Response(PNG)
                : new Response(null, { status: 404 }),
            ),
        },
      );

      assertEquals(res.status, 200);
      const [row] = db.tables.marketing_media_library;
      assertEquals(row.mime_type, "image/png");
      assertEquals(row.client_id, "client-1");
      assertEquals(row.source_message_id, MESSAGE);
      assertEquals(db.files[`wa-media/${TENANT}/${MESSAGE}.jpg`], undefined);
    },
  );

  await t.step(
    "a direct file with no useful type keeps the type the message declares",
    async () => {
      const message = greenPicture();
      message.raw_provider_data.messageData.fileMessageData = {
        ...message.raw_provider_data.messageData.fileMessageData,
        mimeType: "image/jpeg",
      } as typeof message.raw_provider_data.messageData.fileMessageData;
      const db = fakeDb({ chat_messages: [message] });
      const direct = "https://cdn.example.test/file";

      const res = await handleSaveMedia(
        saveRequest(SERVICE_KEY, {
          tenant_id: TENANT,
          message_id: MESSAGE,
          media_url: direct,
        }),
        {
          sb: db.sb,
          serviceRoleKeys: [SERVICE_KEY],
          fetcher: () =>
            Promise.resolve(
              new Response(
                new Blob([JPEG], { type: "application/octet-stream" }),
              ),
            ),
        },
      );

      assertEquals(res.status, 200);
      const body = await res.json();
      assertEquals(body.success, true);
      assertEquals(body.mime_type, "image/jpeg");
      assertEquals(
        db.tables.marketing_media_library[0].mime_type,
        "image/jpeg",
      );
    },
  );

  await t.step(
    "a direct file's own image/jpg type wins over the message's declared type",
    async () => {
      const message = greenPicture();
      message.raw_provider_data.messageData.fileMessageData = {
        ...message.raw_provider_data.messageData.fileMessageData,
        mimeType: "image/png",
      } as typeof message.raw_provider_data.messageData.fileMessageData;
      const db = fakeDb({ chat_messages: [message] });

      const res = await handleSaveMedia(
        saveRequest(SERVICE_KEY, {
          tenant_id: TENANT,
          message_id: MESSAGE,
          media_url: "https://cdn.example.test/photo",
        }),
        {
          sb: db.sb,
          serviceRoleKeys: [SERVICE_KEY],
          fetcher: () =>
            Promise.resolve(
              new Response(new Blob([JPEG], { type: "image/jpg" })),
            ),
        },
      );

      assertEquals(res.status, 200);
      assertEquals((await res.json()).mime_type, "image/jpeg");
    },
  );
});
