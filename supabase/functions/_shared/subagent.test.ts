import { FakeTime } from "jsr:@std/testing@1/time";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "./database.types.ts";
import { fakeSupabaseHttp } from "./testing/fake-supabase-http.ts";
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { spawnSubagent } from "./subagent.ts";

Deno.test("nullable parent is refused before the database insert", async () => {
  using time = new FakeTime();
  void time;

  const origin = "https://subagent.test";
  const http = fakeSupabaseHttp({
    supabaseUrl: origin,
    tables: { agent_tasks: [] },
  });
  const inserts: Array<unknown> = [];
  const db = createClient<Database>(origin, "fixture", {
    auth: { persistSession: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        if (
          request.method === "POST" &&
          new URL(request.url).pathname === "/rest/v1/agent_tasks"
        ) {
          inserts.push(await request.json());
          return Response.json(
            {
              message:
                'null value in column "agent_id" of relation "agent_tasks" violates not-null constraint',
              code: "23502",
            },
            { status: 400 },
          );
        }
        return http.fetch(request);
      },
    },
  });

  await assertRejects(
    () =>
      spawnSubagent(db, {
        tenantId: "tenant",
        parentAgentId: null,
        title: "work",
        prompt: "work",
        deferFire: true,
      }),
    Error,
    "violates not-null constraint",
  );
  assertEquals(inserts.length, 0);
});

Deno.test(
  "subagent dispatch records useful messages for thrown values",
  async (t) => {
    using time = new FakeTime();
    void time;

    for (const synchronous of [false, true]) {
      await t.step(
        synchronous ? "synchronous throw" : "promise rejection",
        async () => {
          const origin = "https://subagent.test";
          const http = fakeSupabaseHttp({
            supabaseUrl: origin,
            tables: { agent_tasks: [] },
          });
          const db = createClient<Database>(origin, "fixture", {
            auth: { persistSession: false },
            global: { fetch: http.fetch },
          });
          const logs: Array<Array<unknown>> = [];
          const originalFetch = globalThis.fetch;
          const originalError = console.error;

          try {
            console.error = (...args: Array<unknown>) => logs.push(args);

            for (const [thrown, expected] of [
              ["connection failed", "connection failed"],
              [null, "Unknown error"],
              [{ message: 42 }, "Unknown error"],
            ] as const) {
              logs.length = 0;
              globalThis.fetch = () => {
                if (synchronous) {
                  throw thrown;
                }

                return Promise.reject(thrown);
              };

              await spawnSubagent(db, {
                tenantId: "tenant",
                parentAgentId: "parent",
                title: "work",
                prompt: "work",
              });

              assertEquals(logs, [
                [
                  synchronous
                    ? "[subagent] run-agent-task invoke threw:"
                    : "[subagent] run-agent-task fire failed:",
                  expected,
                ],
              ]);
            }
          } finally {
            globalThis.fetch = originalFetch;
            console.error = originalError;
          }
        },
      );
    }
  },
);
