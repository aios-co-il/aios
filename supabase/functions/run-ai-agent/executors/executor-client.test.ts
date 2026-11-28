import { assertEquals } from "jsr:@std/assert@1";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "response callbacks can consume the request body while calls retain its JSON",
  async () => {
    const fixture = executorClient(async (request) => ({
      echoed: await request.json(),
    }));
    const response = await fixture.context.supabase.functions.invoke("echo", {
      body: { value: "hello" },
    });

    assertEquals(response.error, null);
    assertEquals(response.data, { echoed: { value: "hello" } });
    assertEquals(fixture.calls[0].body, { value: "hello" });
  },
);
