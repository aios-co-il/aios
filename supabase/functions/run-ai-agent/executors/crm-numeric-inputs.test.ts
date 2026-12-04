import { assert, assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute, type ToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { listClients } from "./client-list.ts";
import { leadToolRoute } from "../tool-execution/lead-tool-route.ts";
import { executeListAgencies } from "./list-agencies.ts";
import { executeListCampaigners } from "./list-campaigners.ts";
import { executeListOnboarding } from "./list-onboarding.ts";
import { executeListProducts } from "./list-products.ts";
import { executeListSalesPeople } from "./list-sales-people.ts";
import { executeListSuppliers } from "./list-suppliers.ts";
const cases: Array<{
  name: string;
  execute: ToolRoute;
  fallback: number;
  multiplier: number;
}> = [
  {
    name: "client-list",
    execute: bindToolRoute(listClients),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "lead-tools",
    execute: (args, context) =>
      leadToolRoute(args, { ...context, name: "list_leads" }),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-agencies",
    execute: bindToolRoute(executeListAgencies),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "list-campaigners",
    execute: bindToolRoute(executeListCampaigners),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "list-onboarding",
    execute: bindToolRoute(executeListOnboarding),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-products",
    execute: bindToolRoute(executeListProducts),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "list-sales-people",
    execute: bindToolRoute(executeListSalesPeople),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "list-suppliers",
    execute: bindToolRoute(executeListSuppliers),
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
