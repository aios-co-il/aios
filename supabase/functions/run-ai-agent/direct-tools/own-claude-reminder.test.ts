import {
  assertEquals,
  assertObjectMatch,
  assertStringIncludes,
} from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executeTool } from "../tool-execution/execute.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { handleDirectTool } from "./handle.ts";

Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");

const USER = "22222222-2222-4222-8222-222222222222";
const LINE = "77777777-7777-4777-8777-777777777777";

/** An owner asks `caller` for a reminder; returns the answer and the task row written. */
async function remind(caller: string) {
  const rows: Record<string, unknown> = {
    ai_agents: [{ id: "agent", is_carmen: true, active: true }],
    user_roles: [{ role: "owner" }],
    profiles: { campaigner_id: null, sales_person_id: null },
    campaigners: null,
    tenant_claude_settings: { claude_byo_enabled: true },
    tenant_users: [{ user_id: USER }],
    tenant_claude_links: [{ id: "link", integration_id: LINE }],
    tenant_claude_routes: [
      { id: "route", link_id: "link", allowed_phones: ["972500000001"] },
    ],
    tenant_claude_requests: [],
    agent_tasks: { id: "task", title: "תזכורת", status: "pending" },
  };
  const { context, calls } = executorClient(
    [],
    200,
    {},
    undefined,
    (url: URL) => rows[url.pathname.split("/").at(-1) ?? ""] ?? [],
  );
  const response = await handleDirectTool(
    {
      tenant_id: crypto.randomUUID(),
      user_id: USER,
      direct_tool: {
        action: "call",
        caller,
        name: "create_agent_task",
        args: {
          title: "תזכורת",
          description: "דני, צריך להתאמן",
          task_skills: ["reminder"],
          scheduled_at: "2099-01-04T07:00:00Z",
        },
      },
    } as Parameters<typeof handleDirectTool>[0],
    context.supabase,
    { executeTool },
  );
  const insert = calls.find(
    (call) => call.method === "POST" && call.url.includes("/agent_tasks"),
  );
  return { body: await response.json(), row: insert?.body };
}

describe("a reminder through create_agent_task", () => {
  it("from a person's own Claude is kept for their own WhatsApp chat", async () => {
    const { body, row } = await remind("claude-byo");

    assertEquals(body.result.reminder_phone, "972500000001");
    const { proof } = (row as { result: { notify: { proof?: string } } }).result
      .notify;
    assertEquals(proof?.length, 64);
    assertObjectMatch(row as Record<string, unknown>, {
      created_by: USER,
      result: {
        notify: { surface: "own_claude", chat_id: "972500000001@c.us" },
        reminder_delivery: { message: "דני, צריך להתאמן" },
      },
    });
  });

  it("from another direct caller never uses that chat, and is not saved without a phone", async () => {
    const { body, row } = await remind("cursor");

    assertStringIncludes(body.result.error, "התזכורת לא נשמרה");
    assertEquals(row, undefined);
  });
});
