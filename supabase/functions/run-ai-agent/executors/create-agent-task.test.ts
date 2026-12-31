import { bindToolRoute } from "../tool-execution/route.ts";
import { describe, it } from "jsr:@std/testing/bdd";
import {
  assert,
  assertEquals,
  assertObjectMatch,
  assertRejects,
} from "jsr:@std/assert@1";
import { executeCreateAgentTask } from "./create-agent-task.ts";
import type { ToolWhatsAppNotify } from "../tool-context.ts";
import { executorClient } from "./executor-client.test-fixture.ts";

Deno.test(
  "a reminder retains its exact originating WhatsApp destination",
  async () => {
    const notify: ToolWhatsAppNotify = {
      surface: "whatsapp",
      chat_id: "group@g.us",
      connection_user_id: "owner",
      integration_id: "line",
    };
    const fixture = executorClient(
      [
        {
          id: "task",
          title: "reminder",
          status: "pending",
          schedule_type: "once",
          scheduled_at: null,
        },
      ],
      200,
      {
        agentId: "agent",
        actorUserId: "22222222-2222-4222-8222-222222222222",
        callerPhone: "+972500000000",
        waNotify: notify,
      },
    );
    const result = await executeCreateAgentTask(
      { title: "reminder", description: "Call" },
      fixture.context,
    );
    assert("agent_task_id" in result);
    assertEquals(result.agent_task_id, "task");
    assertEquals(result.reminder_phone, "+972500000000");
    assertEquals(
      fixture.calls.map((call) => call.method),
      ["POST"],
    );
    const body = fixture.calls[0].body;
    assert(body !== null && typeof body === "object");
    assertObjectMatch(body, {
      agent_id: "agent",
      tenant_id: "t1",
      title: "reminder",
      created_by: "22222222-2222-4222-8222-222222222222",
      result: { notify, reminder_delivery: { message: "Call" } },
    });
  },
);

Deno.test(
  "a weekly reminder is stored as a cron schedule at its Israel hour",
  async () => {
    const fixture = executorClient(
      (request) => {
        if (request.url.includes("/agent_tasks") && request.method === "GET") {
          return [];
        }
        if (request.method === "POST") {
          return {
            id: "task",
            title: "reminder",
            status: "pending",
            schedule_type: "recurring",
            scheduled_at: "2099-01-02T14:00:00Z",
            next_run: "2099-01-02T14:00:00Z",
          };
        }
        return [];
      },
      200,
      { agentId: "agent" },
    );

    const result = await executeCreateAgentTask(
      {
        title: "reminder",
        schedule_type: "weekly",
        // Friday 16:00 in Israel (UTC+2), with the cron Carmen sent in UTC.
        scheduled_at: "2099-01-02T14:00:00Z",
        cron_expression: "0 14 * * 5",
      },
      fixture.context,
    );

    const postCall = fixture.calls.find((call) => call.method === "POST");
    assert(postCall);
    const body = postCall.body;
    assert(body !== null && typeof body === "object");
    assertObjectMatch(body, {
      schedule_type: "recurring",
      cron_expression: "0 16 * * 5",
      timezone: "Asia/Jerusalem",
    });
    assert("next_run" in body && typeof body.next_run === "string");
    assertEquals(new Date(body.next_run as string).getUTCDay(), 5);
    assert("agent_task_id" in result);
    assertEquals(result.scheduled_at_utc, "2099-01-02T14:00:00Z");
  },
);

describe("agent task priority defaults", () => {
  for (const priority of [undefined, "0", 0]) {
    it(`preserves ${JSON.stringify(priority)} through the creation route`, async () => {
      const fixture = executorClient(
        [{ id: "task", title: "Task", status: "pending" }],
        200,
        { agentId: "agent" },
      );
      const route = bindToolRoute(executeCreateAgentTask);

      await route(
        { title: "Task", priority },
        fixture.context,
        async () => undefined,
      );

      const body = fixture.calls[0].body;
      assert(body !== null && typeof body === "object");
      assertObjectMatch(body, { priority: priority === undefined ? 5 : 0 });
    });
  }
});

Deno.test(
  "rejects fallback agent_id from another tenant before inserting",
  async () => {
    const fixture = executorClient([null], 200, { agentId: null });

    await assertRejects(
      () =>
        executeCreateAgentTask(
          { title: "Task", agent_id: "other-tenant-agent" },
          fixture.context,
        ),
      Error,
      "Agent not found in accessible tenants",
    );

    assertEquals(
      fixture.calls.map((call) => [call.method, new URL(call.url).pathname]),
      [["GET", "/rest/v1/ai_agents"]],
    );
    assertEquals(
      new URL(fixture.calls[0].url).searchParams.get("tenant_id"),
      "in.(t1,shared)",
    );
  },
);

Deno.test(
  "a brief that checks a task first is agent work, never a reminder sent as is",
  async () => {
    const notify: ToolWhatsAppNotify = {
      surface: "whatsapp",
      chat_id: "972500000000@c.us",
      connection_user_id: "owner",
      integration_id: "line",
    };
    const fixture = executorClient(
      [{ id: "task", title: "t", status: "pending", schedule_type: "once" }],
      200,
      {
        agentId: "agent",
        actorUserId: "22222222-2222-4222-8222-222222222222",
        callerPhone: "+972500000000",
        waNotify: notify,
      },
    );
    const description =
      "לבדוק משימה 9c3a0695-20fc-435b-abc9-5990a801ea7d. אם היא עדיין פתוחה — לשלוח תזכורת בוואטסאפ לשאנאיה.";
    const result = await executeCreateAgentTask(
      { title: "תזכורת לשאנאיה פעם ביומיים", description },
      fixture.context,
    );
    const body = fixture.calls[0].body as Record<string, unknown>;
    assertEquals(body.result, null);
    assertEquals(body.description, description);
    assert("agent_task_id" in result);
    assertEquals(result.reminder_phone ?? null, null);
  },
);
