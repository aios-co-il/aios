import { executeKbSearch } from "./kb-search.ts";
import { executeKbLearn } from "./kb-learn.ts";
import { stub } from "jsr:@std/testing@1/mock";
import { assert, assertEquals } from "jsr:@std/assert@1";
import { bindToolRoute, type ToolRoute } from "../tool-execution/route.ts";
import {
  executorClient,
  MANAGER_SCOPE,
} from "./executor-client.test-fixture.ts";
import { executeKbListFolder } from "./kb-list-folder.ts";
import { executeKbRecallConversation } from "./kb-recall-conversation.ts";
import { executeRecallMemoryFts } from "./recall-memory-fts.ts";
const cases: Array<{
  name: string;
  execute: ToolRoute;
  fallback: number;
  multiplier: number;
}> = [
  {
    name: "kb-list-folder",
    execute: bindToolRoute(executeKbListFolder),
    fallback: 50,
    multiplier: 1,
  },
  {
    name: "kb-recall-conversation",
    execute: bindToolRoute(executeKbRecallConversation),
    fallback: 10,
    multiplier: 1,
  },
  {
    name: "recall-memory-fts",
    execute: bindToolRoute(executeRecallMemoryFts),
    fallback: 5,
    multiplier: 3,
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
  "KB search preserves zero lookback in semantic and text paths",
  async (t) => {
    for (const semantic of [true, false]) {
      for (const since_days of [undefined, "0", 0]) {
        await t.step(
          `${semantic ? "semantic" : "text"}: ${JSON.stringify(since_days)}`,
          async () => {
            const fixture = executorClient(() => []);
            const route = bindToolRoute(
              (args: Parameters<typeof executeKbSearch>[0], context) =>
                executeKbSearch(args, context, async () =>
                  semantic ? [0] : null,
                ),
            );
            await route(
              { query: "needle", since_days, limit: "0" },
              fixture.context,
              async () => undefined,
            );
            if (semantic) {
              assertEquals(fixture.calls[0].body, {
                p_tenant_id: "t1",
                p_query_embedding: "[0]",
                p_limit: 0,
                ...(since_days === undefined ? {} : { p_since_days: 0 }),
              });
            } else {
              const query = new URL(fixture.calls[0].url);
              assertEquals(query.searchParams.get("limit"), "0");
              assertEquals(
                query.searchParams.has("ref_date"),
                since_days !== undefined,
              );
            }
          },
        );
      }
    }
  },
);

Deno.test(
  "KB importance preserves zero before the existing clamp",
  async (t) => {
    for (const importance of [undefined, "0", 0]) {
      await t.step(JSON.stringify(importance) ?? "omitted", async () => {
        const fixture = executorClient([{ id: "episode", topic: "Topic" }]);
        const send = stub(globalThis, "fetch", () =>
          Promise.resolve(
            new Response(JSON.stringify({ data: [{ embedding: [0] }] })),
          ),
        );
        try {
          const route = bindToolRoute(executeKbLearn);
          await route(
            { topic: "Topic", summary: "Summary", importance },
            fixture.context,
            async () => undefined,
          );
          const body = fixture.calls[0].body;
          assert(
            body !== null && typeof body === "object" && "importance" in body,
          );
          assertEquals(body.importance, importance === undefined ? 5 : 1);
        } finally {
          send.restore();
        }
      });
    }
  },
);
