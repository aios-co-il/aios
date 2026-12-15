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
    for (const [args, field] of [
      [
        { name: "Draft", body_text: "Hello", integration_id: {} },
        "integration_id",
      ],
      [
        { name: "Draft", body_text: "Hello", integration_id: "not-a-uuid" },
        "integration_id",
      ],
      [
        { name: "Draft", body_text: "Hello", integration_id: 123 },
        "integration_id",
      ],
      [{ body_text: "Hello", audience_source: "clients" }, "name"],
      [{ name: "Draft", audience_source: "clients" }, "body_text"],
    ] as const) {
      await assertRejects(
        async () => {
          await route(args, fixture.context, async () => undefined);
        },
        Error,
        field,
      );
    }
    assertEquals(fixture.calls, []);
  },
);
