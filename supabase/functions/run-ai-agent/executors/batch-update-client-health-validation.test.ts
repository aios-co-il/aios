import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeBatchUpdateClientHealth } from "./batch-update-client-health.ts";

Deno.test(
  "batch-update-client-health rejects malformed communication_status before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeBatchUpdateClientHealth);
    const result = await route(
      {
        updates: [
          {
            client_id: "client",
            mood_status: "happy",
            note: "Note",
            communication_status: {},
          },
        ],
      },
      fixture.context,
      async () => undefined,
    );
    assertObjectMatch(result as object, {
      success: false,
      updated: 0,
      failed: 1,
    });
    assertEquals(fixture.calls, []);
  },
);
