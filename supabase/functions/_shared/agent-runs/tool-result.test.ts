import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import type { Database } from "../database.types.ts";
import { toolResultForStorage } from "./tool-result.ts";

Deno.test(
  "SDK result formats keep their existing persisted representation",
  async (t) => {
    using time = new FakeTime();
    void time;

    const multipart = new FormData();
    multipart.set("field", "value");
    const responses = [
      Response.json(
        JSON.parse('{"ok":false,"nested":{"__proto__":{"key":1}}}'),
      ),
      Response.json(null),
      new Response("plain text"),
      new Response(new Uint8Array([1, 2]), {
        headers: { "Content-Type": "application/octet-stream" },
      }),
      new Response(multipart),
      new Response("data: hello\n\n", {
        headers: { "Content-Type": "text/event-stream" },
      }),
    ];

    for (const response of responses) {
      await t.step(response.headers.get("content-type") ?? "text", async () => {
        const writes: Array<unknown> = [];
        const db = createClient<Database>(
          "https://tool-result.test",
          "fixture",
          {
            auth: { persistSession: false },
            global: {
              fetch: async (input, init) => {
                const request = new Request(input, init);
                if (new URL(request.url).pathname.startsWith("/functions/")) {
                  return response;
                }

                writes.push(await request.json());
                return new Response(null, { status: 204 });
              },
            },
          },
        );

        const { data, error } =
          await db.functions.invoke<Parameters<typeof toolResultForStorage>[0]>(
            "tool",
          );
        assertEquals(error, null);

        const result = toolResultForStorage(data) ?? { ok: true };
        const written = await db
          .from("agent_approval_queue")
          .update({ execution_result: result })
          .eq("id", "approval");

        assertEquals(written.error, null);
        assertEquals(writes, [
          JSON.parse(
            JSON.stringify({ execution_result: data ?? { ok: true } }),
          ),
        ]);
        if (!(
          data instanceof Blob ||
          data instanceof FormData ||
          data instanceof Response
        )) {
          assertStrictEquals(toolResultForStorage(data), data);
        }
      });
    }
  },
);
