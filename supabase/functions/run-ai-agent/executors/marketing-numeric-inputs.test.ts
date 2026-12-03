import { assert, assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute, type ToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeListBroadcasts } from "./list-broadcasts.ts";
import { executeListFinance } from "./list-finance.ts";
import { executeListInvoiceUploads } from "./list-invoice-uploads.ts";
import { executeListMarketingWorkItems } from "./list-marketing-work-items.ts";
const cases: Array<{
  name: string;
  execute: ToolRoute;
  fallback: number;
  multiplier: number;
}> = [
  {
    name: "list-broadcasts",
    execute: bindToolRoute(executeListBroadcasts),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-finance",
    execute: bindToolRoute(executeListFinance),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-invoice-uploads",
    execute: bindToolRoute(executeListInvoiceUploads),
    fallback: 30,
    multiplier: 1,
  },
  {
    name: "list-marketing-work-items",
    execute: bindToolRoute(executeListMarketingWorkItems),
    fallback: 30,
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
