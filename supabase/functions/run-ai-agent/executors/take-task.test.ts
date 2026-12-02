import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeTakeTask } from "./take-task.ts";
import {
  executorClient,
  withGlobalFetch,
} from "./executor-client.test-fixture.ts";

describe("take task activity failures", () => {
  it("reports the activity failure and still dispatches a saved Cursor assignment", async () => {
    const task = {
      id: "task",
      title: "Task",
      status: "open",
      assigned_agent: "Cursor",
    };
    const fixture = executorClient(
      [
        task,
        { id: "task" },
        new Response(
          JSON.stringify({ message: "activity unavailable", code: "XX000" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        ),
      ],
      200,
      { userId: "user" },
    );
    const dispatched: Array<string> = [];
    const previousUrl = Deno.env.get("SUPABASE_URL");
    Deno.env.set("SUPABASE_URL", "https://example.supabase.co");

    try {
      await withGlobalFetch(
        (url) => {
          dispatched.push(url.href);
          return {};
        },
        async () => {
          const result = await executeTakeTask(
            { task_id: "task", agent_name: "Cursor" },
            fixture.context,
          );
          assertEquals(result, {
            success: true,
            task,
            activity_error: "activity unavailable",
          });
        },
      );

      assertEquals(dispatched, [
        "https://example.supabase.co/functions/v1/dispatch-cursor-tasks",
      ]);
      assertEquals(
        fixture.calls.map((call) => call.method),
        ["PATCH", "GET", "POST"],
      );
      for (const call of fixture.calls.slice(0, 2)) {
        assertEquals(
          new URL(call.url).searchParams.get("tenant_id"),
          "in.(t1,shared)",
        );
      }
    } finally {
      if (previousUrl === undefined) {
        Deno.env.delete("SUPABASE_URL");
      } else {
        Deno.env.set("SUPABASE_URL", previousUrl);
      }
    }
  });
});
