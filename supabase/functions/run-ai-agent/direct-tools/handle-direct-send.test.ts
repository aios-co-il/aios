import { assertEquals } from "jsr:@std/assert@1";
import { handleDirectTool } from "./handle.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import type { DirectToolDependencies } from "./handle.ts";
import type { DirectSendCall } from "./direct-send.ts";

const USER = "22222222-2222-4222-8222-222222222222";

/** Carmen with send_message, an owner caller and the approval queue. */
function carmenRows(request: Request): unknown {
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
    agent_approval_queue: { id: "approval" },
  };
  if (!table || !(table in rows)) {
    throw new Error(`Unexpected request: ${request.url}`);
  }

  return rows[table];
}

/** A send_message call through handleDirectTool with the wrapper answering sent. */
async function callSend(options: { asCarmen: boolean; sent: Response | null }) {
  const database = executorClient(carmenRows);
  const wrapped: Array<DirectSendCall> = [];
  const executions: Array<string> = [];
  const dependencies: DirectToolDependencies = {
    executeTool: async (input) => {
      executions.push(input.name);
      return { sent_to: "יוסי" };
    },
    notifyApproval: async () => true,
    runsAsCarmen: () => options.asCarmen,
    peerSendNeedsProof: async () => false,
    directSend: async (_db, call) => {
      wrapped.push(call);
      await call.run();
      return options.sent;
    },
  };

  const response = await handleDirectTool(
    {
      tenant_id: "t1",
      user_id: USER,
      direct_tool: {
        action: "call",
        caller: "claude",
        name: "send_message",
        args: { contact_type: "lead", contact_id: "lead", message_text: "Hi" },
      },
    },
    database.context.supabase,
    dependencies,
  );

  return { body: await response.json(), wrapped, executions };
}

Deno.test(
  "Lilo's direct send_message runs through the direct-send wrapper",
  async () => {
    const sent = new Response(
      JSON.stringify({ result: { sent_directly: true } }),
    );

    const { body, wrapped, executions } = await callSend({
      asCarmen: true,
      sent,
    });

    assertEquals(body.result.sent_directly, true);
    assertEquals(
      wrapped.map((c) => [c.name, c.caller, c.userId, c.tenantId]),
      [["send_message", "claude", USER, "t1"]],
    );
    assertEquals(executions, ["send_message"]);
  },
);

Deno.test(
  "a send the wrapper declines (limit, switch off) is queued",
  async () => {
    const { body, wrapped } = await callSend({ asCarmen: true, sent: null });

    assertEquals(body.result.approval_id, "approval");
    assertEquals(wrapped.length, 1);
  },
);

Deno.test(
  "a send that needs approval is queued before the wrapper",
  async () => {
    const { body, wrapped, executions } = await callSend({
      asCarmen: false,
      sent: null,
    });

    assertEquals(body.result.approval_id, "approval");
    assertEquals(wrapped, []);
    assertEquals(executions, []);
  },
);
