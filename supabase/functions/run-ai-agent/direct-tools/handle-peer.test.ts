import { assertEquals } from "jsr:@std/assert@1";
import { handleDirectTool } from "./handle.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import type { DirectToolDependencies } from "./handle.ts";

const USER = "22222222-2222-4222-8222-222222222222";

/** The real direct-tool queries, with the tool call itself recorded instead of run. */
function fixture(responses: Parameters<typeof executorClient>[0]) {
  const database = executorClient(responses);
  const executions: Array<
    Parameters<DirectToolDependencies["executeTool"]>[0]
  > = [];
  const notified: Array<unknown> = [];
  const dependencies: DirectToolDependencies = {
    executeTool: async (input) => {
      executions.push(input);

      return { success: true };
    },
    notifyApproval: async (_db, queued) => {
      notified.push(queued);
      return true;
    },
  };

  return { ...database, executions, notified, dependencies };
}

/** Carmen with send_message enabled, an owner caller, and the approval queue. */
function carmenResponses(request: Request) {
  const table = new URL(request.url).pathname.split("/").at(-1);

  if (table === "ai_agents") {
    return [
      {
        id: "agent",
        name: "Carmen",
        is_carmen: true,
        active: true,
        allowed_tools: ["join_meeting_for_client", "send_message"],
        disabled_tools: [],
      },
    ];
  }

  if (table === "user_roles") {
    return [{ role: "owner" }];
  }

  if (table === "profiles") {
    return { campaigner_id: null };
  }

  if (table === "agent_approval_queue") {
    return { id: "approval" };
  }

  throw new Error(`Unexpected request: ${request.url}`);
}

Deno.test(
  "Lilo (caller claude) runs a queued tool directly, as Carmen does",
  async () => {
    const test = fixture(carmenResponses);
    const response = await handleDirectTool(
      {
        tenant_id: "t1",
        user_id: USER,
        direct_tool: {
          action: "call",
          caller: "claude",
          name: "send_message",
          args: {
            contact_type: "lead",
            contact_id: "lead",
            message_text: "Hi",
          },
        },
      },
      test.context.supabase,
      { ...test.dependencies, runsAsCarmen: (caller) => caller === "claude" },
    );
    assertEquals((await response.json()).result, { success: true });
    assertEquals(
      test.executions.map((e) => [e.name, e.surface]),
      [["send_message", "agent_direct"]],
    );
    assertEquals(test.notified, []);
    assertEquals(
      test.calls.some((call) =>
        call.url.includes("/rest/v1/agent_approval_queue"),
      ),
      false,
    );
  },
);

Deno.test("Lilo's send to a client card is refused, never queued", async () => {
  const test = fixture(carmenResponses);
  const response = await handleDirectTool(
    {
      tenant_id: "t1",
      user_id: USER,
      direct_tool: {
        action: "call",
        caller: "claude",
        name: "send_message",
        args: { contact_type: "client", contact_id: "c", message_text: "Hi" },
      },
    },
    test.context.supabase,
    { ...test.dependencies, runsAsCarmen: () => true },
  );
  const { result } = await response.json();
  assertEquals(result.error, "client_card_send_not_direct");
  assertEquals(result.approval_id, undefined);
  assertEquals(test.executions, []);
});

Deno.test(
  "Lilo's group send goes out directly, the guard checks it as owner_send",
  async () => {
    const test = fixture(carmenResponses);
    const response = await handleDirectTool(
      {
        tenant_id: "t1",
        user_id: USER,
        direct_tool: {
          action: "call",
          caller: "claude",
          name: "send_message",
          args: { contact_type: "group", contact_id: "g", message_text: "Hi" },
        },
      },
      test.context.supabase,
      { ...test.dependencies, runsAsCarmen: () => true },
    );
    assertEquals((await response.json()).result, { success: true });
    assertEquals(
      test.executions.map((e) => [e.name, e.surface]),
      [["send_message", "agent_direct"]],
    );
  },
);
