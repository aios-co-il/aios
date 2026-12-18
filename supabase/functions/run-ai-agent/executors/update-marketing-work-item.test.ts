import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import { executorClient } from "./executor-client.test-fixture.ts";
import { executeUpdateMarketingWorkItem } from "./update-marketing-work-item.ts";

Deno.test(
  "a malformed marketing patch prevents the entire update",
  async () => {
    const fixture = executorClient(() => []);
    const route = bindToolRoute(executeUpdateMarketingWorkItem);

    await assertRejects(
      async () => {
        await route(
          {
            item_id: "item",
            title: "New",
            payload_patch: [{ brief_text: "new" }],
          },
          fixture.context,
          async () => undefined,
        );
      },
      Error,
      "payload_patch",
    );

    assertEquals(fixture.calls, []);
  },
);
