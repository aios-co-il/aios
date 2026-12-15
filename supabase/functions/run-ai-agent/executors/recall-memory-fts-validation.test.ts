import { assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeRecallMemoryFts } from "./recall-memory-fts.ts";

Deno.test(
  "memory FTS preserves zero and the omitted limit default",
  async (t) => {
    const route = bindToolRoute(executeRecallMemoryFts);
    for (const [limit, expected] of [
      [undefined, "15"],
      ["0", "0"],
      [0, "0"],
    ] as const) {
      await t.step(String(limit), async () => {
        const fixture = executorClient(() => [], 200, MANAGER_SCOPE);
        await route(
          { query: "needle", limit },
          fixture.context,
          async () => undefined,
        );
        const limits = fixture.calls
          .map((call) => new URL(call.url).searchParams.get("limit"))
          .filter((limit) => limit !== null);
        assertEquals(limits.length > 0, true);
        for (const limit of limits) {
          assertEquals(limit, expected);
        }
      });
    }
  },
);
