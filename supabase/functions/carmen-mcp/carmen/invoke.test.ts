import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { withRuntime } from "../../_shared/testing/served-handler.ts";
import { invokeCarmen } from "./invoke.ts";

const CALL = { message: "question", tenantId: "tenant-1", userId: "user-1" };

Deno.test(
  "Carmen reply retains legacy scalar output and tool metadata coercion",
  async () => {
    await withRuntime(
      {
        env: {},
        fetch: async () =>
          Response.json({
            success: true,
            output: 123,
            conversation_id: 42,
            tools_used: [1, "search"],
          }),
      },
      async () => {
        assertEquals(await invokeCarmen(CALL), {
          output: "123",
          conversation_id: "42",
          tools_used: ["1", "search"],
        });
      },
    );
  },
);

Deno.test("valid non-object JSON retains the empty reply error", async () => {
  await withRuntime(
    { env: {}, fetch: async () => Response.json(null) },
    async () => {
      await assertRejects(
        () => invokeCarmen(CALL),
        Error,
        "Carmen returned an empty reply",
      );
    },
  );
});

Deno.test("invalid response JSON retains its parse error", async () => {
  await withRuntime(
    { env: {}, fetch: async () => new Response("not JSON") },
    async () => {
      await assertRejects(
        () => invokeCarmen(CALL),
        Error,
        "Carmen returned non-JSON response",
      );
    },
  );
});
