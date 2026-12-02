import { assert, assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute, type ToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeListAutomations } from "./list-automations.ts";
import { executeListClientMedia } from "./list-client-media.ts";
import { executeListGoals } from "./list-goals.ts";
import { executeListWaGroups } from "./list-wa-groups.ts";
import { executeRecallSkills } from "./recall-skills.ts";
const cases: Array<{
  name: string;
  execute: ToolRoute;
  fallback: number;
  multiplier: number;
}> = [
  {
    name: "list-automations",
    execute: bindToolRoute(executeListAutomations),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "list-client-media",
    execute: bindToolRoute(executeListClientMedia),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-goals",
    execute: bindToolRoute(executeListGoals),
    fallback: 20,
    multiplier: 1,
  },
  {
    name: "list-wa-groups",
    execute: bindToolRoute(executeListWaGroups),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "recall-skills",
    execute: bindToolRoute(executeRecallSkills),
    fallback: 5,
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
