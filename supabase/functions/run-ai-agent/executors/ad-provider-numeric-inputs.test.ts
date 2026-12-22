import { executeGetFacebookCampaignData } from "./get-facebook-campaign-data.ts";
import { assert, assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute, type ToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeListCampaignSchedules } from "./list-campaign-schedules.ts";
const cases: Array<{
  name: string;
  execute: ToolRoute;
  fallback: number;
  multiplier: number;
}> = [
  {
    name: "list-campaign-schedules",
    execute: bindToolRoute(executeListCampaignSchedules),
    fallback: 50,
    multiplier: 1,
  },
];

Deno.test(
  "numeric query limits preserve zero and retain omitted defaults",
  async (t) => {
    for (const item of cases) {
      for (const limit of [undefined, "0", 0]) {
        await t.step(`${item.name}: ${JSON.stringify(limit)}`, async () => {
          const fixture = executorClient(() => [], 200, MANAGER_SCOPE);
          await item.execute(
            { query: "needle", limit },
            fixture.context,
            async () => undefined,
          );
          const queries = fixture.calls
            .map((call) => new URL(call.url))
            .filter((url) => url.searchParams.has("limit"));
          assert(queries.length > 0);
          for (const query of queries) {
            assertEquals(
              query.searchParams.get("limit"),
              String(
                (limit === undefined ? item.fallback : 0) * item.multiplier,
              ),
            );
          }
        });
      }
    }
  },
);

Deno.test(
  "Facebook lookback preserves zero instead of selecting thirty days",
  async (t) => {
    for (const days of [undefined, "0", 0]) {
      await t.step(JSON.stringify(days) ?? "omitted", async () => {
        const fixture = executorClient(
          (request) =>
            new URL(request.url).pathname.endsWith("/clients")
              ? { tenant_id: "t1" }
              : [],
          200,
          MANAGER_SCOPE,
        );
        const route = bindToolRoute(executeGetFacebookCampaignData);
        const result = await route(
          { client_id: "client", days },
          fixture.context,
          async () => undefined,
        );
        assert(
          result !== null && typeof result === "object" && "period" in result,
        );
        assertEquals(result.period, `${days === undefined ? 30 : 0} days`);
        if (days !== undefined) {
          assertEquals(fixture.calls, []);
          assertEquals(result, { count: 0, campaigns: [], period: "0 days" });
        }
      });
    }
  },
);
