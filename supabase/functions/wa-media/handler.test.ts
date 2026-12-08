import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../_shared/wa-media/archive.test-fixture.ts";
import { handleWaMedia } from "./handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MESSAGE = "33333333-3333-4333-8333-333333333333";
const TOKEN = "a".repeat(64);
const FUTURE = "2999-01-01T00:00:00.000Z";

/** The stored hash of a token, as wa_media_link writes it. */
async function hashOf(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** A GET of a link. */
function linkRequest(tenant: string, token: string): Request {
  return new Request(
    `https://api.example.test/functions/v1/wa-media?tenant=${tenant}&t=${token}`,
  );
}

Deno.test("handleWaMedia", async (t) => {
  Deno.env.set("SUPABASE_URL", "https://ref.supabase.co");
  Deno.env.set("PUBLIC_API_URL", "https://api.example.test");
  const link = {
    tenant_id: TENANT,
    token_hash: await hashOf(TOKEN),
    message_id: MESSAGE,
    expires_at: FUTURE,
  };
  const kept = {
    tenant_id: TENANT,
    message_id: MESSAGE,
    bucket_path: `${TENANT}/${MESSAGE}.jpg`,
    mime_type: "image/jpeg",
    file_size: 3,
  };

  await t.step(
    "a valid link redirects to a signed URL on the public domain",
    async () => {
      const { sb } = fakeDb({
        wa_media_links: [link],
        wa_message_media: [kept],
      });

      const res = await handleWaMedia(linkRequest(TENANT, TOKEN), sb);

      assertEquals(res.status, 302);
      assertEquals(
        res.headers.get("location"),
        `https://api.example.test/storage/v1/object/sign/wa-media/${TENANT}/${MESSAGE}.jpg?token=t300`,
      );
    },
  );

  await t.step("the token does not open another tenant's message", async () => {
    const { sb } = fakeDb({ wa_media_links: [link], wa_message_media: [kept] });

    const res = await handleWaMedia(linkRequest(OTHER, TOKEN), sb);

    assertEquals(res.status, 404);
  });

  await t.step(
    "an expired, unknown or malformed link is not found",
    async () => {
      const expired = { ...link, expires_at: "2000-01-01T00:00:00.000Z" };
      const { sb } = fakeDb({
        wa_media_links: [expired],
        wa_message_media: [kept],
      });

      assertEquals(
        (await handleWaMedia(linkRequest(TENANT, TOKEN), sb)).status,
        404,
      );
      assertEquals(
        (await handleWaMedia(linkRequest(TENANT, "b".repeat(64)), sb)).status,
        404,
      );
      assertEquals(
        (await handleWaMedia(linkRequest(TENANT, "x"), sb)).status,
        404,
      );
    },
  );

  await t.step(
    "a message not kept yet whose file is gone is not available",
    async () => {
      const { sb } = fakeDb({
        wa_media_links: [link],
        chat_messages: [
          {
            id: MESSAGE,
            tenant_id: TENANT,
            provider: "green_api",
            integration_id: null,
            raw_provider_data: {},
          },
        ],
      });

      const res = await handleWaMedia(linkRequest(TENANT, TOKEN), sb);

      assertEquals(res.status, 404);
      assertEquals(await res.text(), "media not available: no_media");
    },
  );

  await t.step("a POST keeps a file only for the service role", async () => {
    const { sb } = fakeDb({ wa_message_media: [kept] });
    /** A POST asking to keep the message's file. */
    function archive(
      authorization?: string,
      body: unknown = { tenant_id: TENANT, message_id: MESSAGE },
    ): Promise<Response> {
      return handleWaMedia(
        new Request("https://api.example.test/functions/v1/wa-media", {
          method: "POST",
          headers: authorization ? { Authorization: authorization } : {},
          body: JSON.stringify(body),
        }),
        sb,
        ["service-key"],
      );
    }

    assertEquals((await archive()).status, 403);
    assertEquals((await archive("Bearer anon-key")).status, 403);
    assertEquals(
      (await archive("Bearer service-key", { tenant_id: "x" })).status,
      400,
    );
    const res = await archive("Bearer service-key");
    assertEquals(res.status, 200);
    assertEquals(await res.json(), {
      ok: true,
      path: `${TENANT}/${MESSAGE}.jpg`,
    });
    const other = await archive("Bearer service-key", {
      tenant_id: OTHER,
      message_id: MESSAGE,
    });
    assertEquals((await other.json()).ok, false);
  });

  Deno.env.delete("PUBLIC_API_URL");
});
