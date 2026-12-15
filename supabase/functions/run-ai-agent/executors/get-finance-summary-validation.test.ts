import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeGetFinanceSummary } from "./get-finance-summary.ts";

Deno.test(
  "get-finance-summary rejects malformed month before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeGetFinanceSummary);
    for (const month of [{}, "2026-13", "2026-02-15"]) {
      await assertRejects(
        async () => {
          await route({ month }, fixture.context, async () => undefined);
        },
        Error,
        "month",
      );
    }
    assertEquals(fixture.calls, []);
  },
);
