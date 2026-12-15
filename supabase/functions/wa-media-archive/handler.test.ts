import { assertEquals } from "jsr:@std/assert@1";
import { fakeDb } from "../_shared/wa-media/archive.test-fixture.ts";
import { handleWaMediaArchive } from "./handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const MESSAGE = "33333333-3333-4333-8333-333333333333";

Deno.test(
  "handleWaMediaArchive keeps a file only for the service role",
  async () => {
    const { sb } = fakeDb({
      wa_message_media: [
        {
          tenant_id: TENANT,
          message_id: MESSAGE,
          bucket_path: `${TENANT}/${MESSAGE}.jpg`,
          mime_type: "image/jpeg",
          file_size: 3,
        },
      ],
    });
    /** A request asking to keep the message's file. */
    function archive(
      authorization?: string,
      body: unknown = { tenant_id: TENANT, message_id: MESSAGE },
      method = "POST",
    ): Promise<Response> {
      return handleWaMediaArchive(
        new Request("https://api.example.test/functions/v1/wa-media-archive", {
          method,
          headers: authorization ? { Authorization: authorization } : {},
          body: method === "POST" ? JSON.stringify(body) : undefined,
        }),
        sb,
        ["service-key"],
      );
    }

    assertEquals((await archive("Bearer service-key", {}, "GET")).status, 405);
    assertEquals((await archive()).status, 403);
    assertEquals((await archive("Bearer anon-key")).status, 403);
    assertEquals(
      (await archive("Bearer service-key", { tenant_id: "x" })).status,
      400,
    );
    assertEquals((await archive("Bearer service-key", null)).status, 400);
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
  },
);
