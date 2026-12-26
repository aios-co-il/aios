import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const RUN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const AGENT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

Deno.test(
  "authorized edge dispatch preserves object args and omits scalar and array spreading",
  async () => {
    using time = new FakeTime();
    void time;

    const origin = "https://executor.test";
    const bodies: Array<unknown> = [];

    for (const input of ["legacy", ["legacy"], { value: "keep" }]) {
      let round = 0;
      const http = fakeSupabaseHttp({
        supabaseUrl: origin,
        tables: {
          agent_runs: [
            {
              id: RUN,
              tenant_id: TENANT,
              agent_id: AGENT,
              goal: "work",
              context: {},
              status: "running",
              current_step: 0,
              max_steps: 2,
              model: "gpt-4o-mini",
              total_tokens_in: 0,
              total_tokens_out: 0,
            },
          ],
          ai_agents: [
            {
              id: AGENT,
              tenant_id: TENANT,
              engine: "gpt-4o-mini",
              system_prompt: "system",
            },
          ],
          agent_tools: [
            {
              id: "tool",
              tenant_id: TENANT,
              name: "do_work",
              display_name: "work",
              description: null,
              input_schema: null,
              handler_kind: "edge",
              handler_ref: "worker",
              requires_approval: false,
              enabled: true,
            },
          ],
        },
        other: () =>
          Response.json({
            choices: [
              {
                message:
                  round++ === 0
                    ? {
                        content: null,
                        tool_calls: [
                          {
                            id: "call",
                            type: "function",
                            function: {
                              name: "do_work",
                              arguments: JSON.stringify(input),
                            },
                          },
                        ],
                      }
                    : { content: "done" },
              },
            ],
            usage: {},
          }),
      });

      /** Fake executor transport for this handler call. */
      async function fetcher(
        url: string | URL | Request,
        init?: RequestInit,
      ): Promise<Response> {
        const request = new Request(url, init);

        if (new URL(request.url).pathname === "/functions/v1/worker") {
          bodies.push(await request.json());

          return Response.json({ ok: true });
        }

        return http.fetch(request);
      }

      const response = await withRuntime(
        {
          env: {
            SUPABASE_URL: origin,
            SUPABASE_SERVICE_ROLE_KEY: "service",
            OPENAI_API_KEY: "model",
          },
          fetch: fetcher,
        },
        async () => {
          const handler = await servedHandler(
            new URL("./index.ts", import.meta.url),
          );

          return handler(
            new Request(`${origin}/functions/v1/run-ai-agent-v2`, {
              method: "POST",
              headers: { Authorization: "Bearer service" },
              body: JSON.stringify({ run_id: RUN, tenant_id: TENANT }),
            }),
          );
        },
      );

      assertEquals(response.status, 200);
    }

    const context = { _run_id: RUN, _tenant_id: TENANT, _agent_id: AGENT };

    assertEquals(bodies, [context, context, { value: "keep", ...context }]);
  },
);
