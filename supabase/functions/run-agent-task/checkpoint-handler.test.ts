import { assertEquals } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

Deno.test(
  "task handler normalizes saved history before calling the agent",
  async () => {
    const origin = "https://checkpoint.test";
    const http = fakeSupabaseHttp({
      supabaseUrl: origin,
      tables: {
        agent_tasks: [
          {
            id: "task",
            tenant_id: "tenant",
            agent_id: "agent",
            title: "work",
            status: "pending",
            result: {
              conversation_history: [
                { role: "assistant", content: "keep" },
                { role: "alien", content: "skip" },
              ],
              tool_log: [null],
            },
          },
        ],
        ai_agents: [{ id: "agent", tenant_id: "tenant", active: true }],
      },
    });
    const histories: Array<unknown> = [];
    /** Fake executor transport for this handler call. */
    async function fetcher(
      input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> {
      const request = new Request(input, init);
      if (new URL(request.url).pathname === "/functions/v1/run-ai-agent") {
        histories.push((await request.json()).conversation_history);
        return Response.json({
          output: 42,
          tools_used: "bad",
          tool_log: [],
        });
      }
      return http.fetch(request);
    }
    const response = await withRuntime(
      {
        env: {
          SUPABASE_URL: origin,
          SUPABASE_SERVICE_ROLE_KEY: "service",
          SUPABASE_ANON_KEY: "anon",
        },
        fetch: fetcher,
      },
      async () => {
        const handler = await servedHandler(
          new URL("./index.ts", import.meta.url),
        );
        return handler(
          new Request(`${origin}/functions/v1/run-agent-task`, {
            method: "POST",
            headers: { Authorization: "Bearer service" },
            body: JSON.stringify({ task_id: "task" }),
          }),
        );
      },
    );
    assertEquals(response.status, 200);
    assertEquals((await response.json()).output, "");
    assertEquals(histories, [[{ role: "assistant", content: "keep" }]]);
  },
);
