import { FakeTime } from "jsr:@std/testing@1/time";
import { assertEquals, assertObjectMatch } from "jsr:@std/assert@1";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

/** Call the real task endpoint with a stored checkpoint and an isolated executor. */
async function runCheckpointTask(checkpoint: unknown) {
  // Dispose SDK refresh timers after each isolated handler invocation.
  const time = new FakeTime("2026-12-11T10:00:00Z");

  try {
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
            result: checkpoint,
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

        return Response.json({ output: 42, tools_used: "bad", tool_log: [] });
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

    return { response, histories, calls: http.calls };
  } finally {
    time.restore();
  }
}

Deno.test(
  "task handler normalizes saved history and executor response",
  async () => {
    const { response, histories } = await runCheckpointTask({
      conversation_history: [
        { role: "assistant", content: "keep" },
        { role: "alien", content: "skip" },
      ],
      tool_log: [null],
    });

    assertEquals(response.status, 200);
    assertEquals((await response.json()).output, "");
    assertEquals(histories, [[{ role: "assistant", content: "keep" }]]);
  },
);

Deno.test(
  "normalized malformed WhatsApp reminder still refuses missing origin before execution",
  async () => {
    const { response, histories, calls } = await runCheckpointTask({
      reminder_delivery: { message: "reminder" },
      notify: { surface: "whatsapp", chat_id: 42, is_group: true },
    });

    assertEquals(response.status, 502);
    assertEquals(await response.json(), {
      success: false,
      error:
        "WhatsApp reminder missing originating chat_id — refusing to send to a live session",
      retrying: true,
    });
    assertEquals(histories, []);
    assertEquals(
      calls.filter((call) => call.url.pathname.startsWith("/functions/v1/"))
        .length,
      0,
    );
  },
);

Deno.test(
  "malformed WhatsApp routing cannot default into a deliverable target",
  async () => {
    for (const invalid of [
      { is_group: "true" },
      { automation_id: 42 },
      { connection_user_id: {} },
    ]) {
      const { response, histories, calls } = await runCheckpointTask({
        reminder_delivery: { message: "reminder" },
        notify: {
          surface: "whatsapp",
          chat_id: "972500000000@c.us",
          tenant_id: "tenant",
          is_group: false,
          ...invalid,
        },
      });

      assertEquals(response.status, 502);
      assertEquals(histories, []);
      assertEquals(
        calls.filter((call) => call.url.pathname.startsWith("/functions/v1/"))
          .length,
        0,
      );
    }
  },
);

Deno.test(
  "task completion retains opaque legacy notification metadata",
  async () => {
    const notify = { surface: "other", chat_id: 42 };
    const { response, calls } = await runCheckpointTask({ notify });

    assertEquals(response.status, 200);

    const saved = calls.findLast(
      (call) =>
        call.method === "PATCH" && call.url.pathname === "/rest/v1/agent_tasks",
    );

    assertObjectMatch(saved?.body, { result: { notify } });
    assertEquals(
      calls.filter(
        (call) => call.url.pathname === "/functions/v1/execute-action-step",
      ).length,
      0,
    );
  },
);
