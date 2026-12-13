import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeCreateBroadcast } from "./create-broadcast.ts";

Deno.test(
  "create-broadcast rejects malformed integration_id before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeCreateBroadcast);
    await assertRejects(
      async () => {
        await route(
          { name: "Draft", body_text: "Hello", integration_id: {} },
          fixture.context,
          async () => undefined,
        );
      },
      Error,
      "integration_id",
    );
    assertEquals(fixture.calls, []);
  },
);
