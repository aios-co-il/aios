import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { FakeTime } from "jsr:@std/testing@1/time";
import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";
import { cancelledBeforeStart } from "./cancelled-task.ts";

describe("a cancelled task", () => {
  it("is not run by a service call that was already on its way", async () => {
    const { response, patches, functionCalls } = await runCancelledTask();

    assertEquals(response.status, 200);
    assertEquals(await response.json(), {
      success: true,
      message: "Task was cancelled",
    });
    assertEquals(patches, [{ status: "pending" }]);
    assertEquals(functionCalls, 0);
  });

  it("still finishes a run that started, and still runs by hand", () => {
    const off = { enabled: false, run_count: 0 };

    assertEquals(cancelledBeforeStart("service", off), true);
    assertEquals(
      cancelledBeforeStart("service", { ...off, run_count: 1 }),
      false,
    );
    assertEquals(cancelledBeforeStart("user", off), false);
    assertEquals(
      cancelledBeforeStart("service", { ...off, enabled: true }),
      false,
    );
  });
});

/** Runs the real handler, as the dispatcher calls it, on a reminder cancelled after its claim. */
async function runCancelledTask() {
  const time = new FakeTime("2026-12-26T08:00:00Z");
  try {
    const origin = "https://cancelled.test";
    const http = fakeSupabaseHttp({
      supabaseUrl: origin,
      tables: {
        agent_tasks: [
          {
            id: "task",
            tenant_id: "tenant",
            agent_id: "agent",
            title: "reminder",
            status: "running",
            enabled: false,
            run_count: 0,
            result: {
              reminder_delivery: { message: "reminder" },
              notify: {
                surface: "whatsapp",
                chat_id: "972500000000@c.us",
                tenant_id: "tenant",
              },
            },
          },
        ],
      },
    });
    const response = await withRuntime(
      {
        env: {
          SUPABASE_URL: origin,
          SUPABASE_SERVICE_ROLE_KEY: "service",
          SUPABASE_ANON_KEY: "anon",
        },
        fetch: http.fetch,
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
    return {
      response,
      patches: http.calls
        .filter((call) => call.method === "PATCH")
        .map((call) => call.body),
      functionCalls: http.calls.filter((call) =>
        call.url.pathname.startsWith("/functions/v1/"),
      ).length,
    };
  } finally {
    time.restore();
  }
}
