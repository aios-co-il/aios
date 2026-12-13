import { assertEquals } from "jsr:@std/assert@1";
import { handleDirectTool } from "./handle.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import type { DirectToolDependencies } from "./handle.ts";

const USER = "22222222-2222-4222-8222-222222222222";

/** Exercises the actual direct-tool query/order and replaces only external tool side effects. */
function fixture(
  responses: Parameters<typeof executorClient>[0],
  result: unknown = { success: true },
) {
  const database = executorClient(responses);
  const executions: Array<
    Parameters<DirectToolDependencies["executeTool"]>[0]
  > = [];
  const notified: Array<
    Parameters<NonNullable<DirectToolDependencies["notifyApproval"]>>[1]
  > = [];
  const dependencies: DirectToolDependencies = {
    executeTool: async (input) => {
      executions.push(input);

      return result;
    },
    notifyApproval: async (_db, queued) => {
      notified.push(queued);
      return true;
    },
  };

  return { ...database, executions, notified, dependencies };
}

/** Carmen with send_message and an owner caller; any other request throws. */
function carmenCallerRows(request: Request): unknown {
  const table = new URL(request.url).pathname.split("/").at(-1);
  const rows: Record<string, unknown> = {
    ai_agents: [
      {
        id: "agent",
        name: "Carmen",
        is_carmen: true,
        active: true,
        allowed_tools: ["send_message"],
        disabled_tools: [],
      },
    ],
    user_roles: [{ role: "owner" }],
    profiles: { campaigner_id: null },
  };
  if (!table || !(table in rows)) {
    throw new Error(`Unexpected request: ${request.url}`);
  }

  return rows[table];
}

Deno.test(
  "sensitive direct-tool calls enqueue approval after caller resolution without executing",
  async () => {
    const test = fixture((request) => {
      if (request.url.includes("agent_approval_queue")) {
        return { id: "approval" };
      }

      return carmenCallerRows(request);
    });
    const response = await handleDirectTool(
      {
        tenant_id: "t1",
        user_id: USER,
        direct_tool: {
          action: "call",
          name: "send_message",
          args: {
            contact_type: "client",
            contact_id: "client",
            message_text: "Hello",
          },
        },
      },
      test.context.supabase,
      test.dependencies,
    );
    assertEquals((await response.json()).result.approval_id, "approval");
    assertEquals(test.executions, []);
    assertEquals(
      test.notified.map((queued) => [
        queued.tenantId,
        queued.approvalId,
        queued.name,
      ]),
      [["t1", "approval", "send_message"]],
    );
    assertEquals(
      [test.calls[0].method, new URL(test.calls[0].url).pathname],
      ["GET", "/rest/v1/ai_agents"],
    );
    assertEquals(
      test.calls
        .slice(1, 3)
        .map((call) => new URL(call.url).pathname)
        .sort(),
      ["/rest/v1/profiles", "/rest/v1/user_roles"],
    );
    assertEquals(
      [test.calls[3].method, new URL(test.calls[3].url).pathname],
      ["POST", "/rest/v1/agent_approval_queue"],
    );
    const body = test.calls[3].body as {
      tool_name: string;
      tool_input: unknown;
      requested_by: string;
      status: string;
    };
    assertEquals(
      [body.tool_name, body.tool_input, body.requested_by, body.status],
      [
        "send_message",
        { contact_type: "client", contact_id: "client", message_text: "Hello" },
        USER,
        "pending",
      ],
    );
  },
);

Deno.test(
  "service-approved execution retains its out-of-band marker before updating terminal status",
  async () => {
    const row = {
      id: "approval",
      tenant_id: "t1",
      requested_by: null,
      agent_id: "agent",
      action_type: "agent_direct_tool",
      status: "pending",
      tool_name: "read",
      tool_input: { id: "client" },
      approved_at: null,
    };
    const test = fixture([row, null]);
    const response = await handleDirectTool(
      { direct_tool: { action: "execute_approved", approval_id: "approval" } },
      test.context.supabase,
      test.dependencies,
    );
    assertEquals(response.status, 200);
    assertEquals(test.executions.length, 1);
    assertEquals(test.executions[0].approval, {
      outOfBand: true,
      approvalId: "approval",
    });
    assertEquals(
      [test.executions[0].name, test.executions[0].args],
      ["read", { id: "client" }],
    );
    assertEquals(
      test.calls.map((call) => call.method),
      ["GET", "PATCH"],
    );
    assertEquals((test.calls[1].body as { status: string }).status, "executed");
  },
);

Deno.test(
  "executed/rejected approvals stop before any scope lookup, tool call or status write",
  async () => {
    for (const status of ["executed", "rejected"]) {
      const test = fixture([
        { id: "approval", action_type: "agent_direct_tool", status },
      ]);
      const response = await handleDirectTool(
        {
          direct_tool: { action: "execute_approved", approval_id: "approval" },
        },
        test.context.supabase,
        test.dependencies,
      );
      assertEquals(response.status, 409);
      assertEquals(await response.json(), { error: `approval_${status}` });
      assertEquals(test.executions, []);
      assertEquals(test.calls.length, 1);
    }
  },
);

Deno.test(
  "a still-pending tool result marks direct approval execution failed",
  async () => {
    const test = fixture(
      [
        {
          id: "approval",
          tenant_id: "t1",
          requested_by: null,
          action_type: "agent_direct_tool",
          status: "pending",
          tool_name: "read",
          tool_input: {},
        },
        null,
      ],
      { pending_approval: true },
    );
    const response = await handleDirectTool(
      { direct_tool: { action: "execute_approved", approval_id: "approval" } },
      test.context.supabase,
      test.dependencies,
    );
    assertEquals(response.status, 400);
    assertEquals((test.calls[1].body as { status: string }).status, "failed");
  },
);

Deno.test(
  "a send_message that may skip the queue runs through directSend and is not queued",
  async () => {
    const test = fixture(carmenCallerRows);
    const sent: Array<string> = [];
    test.dependencies.directSend = async (_db, call) => {
      sent.push(call.name);
      await call.run();
      return new Response(JSON.stringify({ result: { sent_directly: true } }));
    };

    const response = await handleDirectTool(
      {
        tenant_id: "t1",
        user_id: USER,
        direct_tool: {
          action: "call",
          name: "send_message",
          args: {
            contact_type: "lead",
            contact_id: "lead",
            message_text: "Hi",
          },
        },
      },
      test.context.supabase,
      test.dependencies,
    );

    assertEquals((await response.json()).result.sent_directly, true);
    assertEquals(sent, ["send_message"]);
    assertEquals(
      test.executions.map((e) => [e.name, e.surface, e.approval]),
      [["send_message", "agent_direct", undefined]],
    );
    assertEquals(test.notified, []);
    assertEquals(
      test.calls.some((c) => c.url.includes("agent_approval_queue")),
      false,
    );
  },
);
