import { assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeListIntegrations } from "./list-integrations.ts";

Deno.test("list_integrations keeps the type filter optional", async (t) => {
  const execute = bindToolRoute(executeListIntegrations);

  for (const [args, expected] of [
    [{}, null],
    [{ type: "" }, null],
    [{ type: "green_api" }, "in.(green_api)"],
  ] as const) {
    await t.step(JSON.stringify(args), async () => {
      const fixture = executorClient(() => [], 200, MANAGER_SCOPE);

      await execute(args, fixture.context, async () => undefined);

      assertEquals(
        fixture.calls.map((call) =>
          new URL(call.url).searchParams.get("integration_type"),
        ),
        [expected],
      );
    });
  }
});
