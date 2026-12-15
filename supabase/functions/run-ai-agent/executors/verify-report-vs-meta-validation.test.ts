import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeVerifyReportVsMeta } from "./verify-report-vs-meta.ts";

Deno.test(
  "verify-report-vs-meta rejects malformed client_id before reaching its fallback",
  async () => {
    const fixture = executorClient([[]], 200, {
      isManagerRole: true,
      actorUserId: "actor",
    });
    const route = bindToolRoute(executeVerifyReportVsMeta);
    await assertRejects(
      async () => {
        await route({ client_id: {} }, fixture.context, async () => undefined);
      },
      Error,
      "client_id",
    );
    assertEquals(fixture.calls, []);
  },
);
