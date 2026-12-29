import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { executorClient } from "../executors/executor-client.test-fixture.ts";
import { directSender } from "./direct-send.ts";
import { handleDirectTool } from "./handle.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const TENANT = "66666666-6666-4666-8666-666666666666";

type Setup = {
  /** The org's row; null = none, undefined = the read fails. */
  setting?: { own_claude_requires_approval: boolean } | null;
  caller?: string;
  role?: string;
  sentThisHour?: number;
  killSwitch?: boolean;
  /** What the tool answers. */
  answer?: Record<string, unknown>;
};

/** Runs a direct call against an org whose switch is `setting`. */
async function run(direct: Record<string, unknown>, setup: Setup) {
  const logged: Array<Record<string, unknown>> = [];
  const copies: Array<unknown> = [];
  const executions: Array<string> = [];
  const { context, calls } = executorClient(async (request: Request) => {
    const table = new URL(request.url).pathname.split("/").at(-1);
    if (table === "tenant_agent_approval_settings") {
      return setup.setting === undefined
        ? new Response(JSON.stringify({ message: "down" }), { status: 500 })
        : setup.setting;
    }
    if (table === "agent_approval_queue") {
      if (request.method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: { "Content-Range": `*/${setup.sentThisHour ?? 0}` },
        });
      }
      if (request.method === "POST") {
        logged.push(await request.clone().json());
      }
      return { id: "row" };
    }
    const rows: Record<string, unknown> = {
      ai_agents: [{ id: "agent", is_carmen: true, active: true }],
      user_roles: [{ role: setup.role ?? "owner" }],
      profiles: { campaigner_id: null },
    };
    return rows[table ?? ""] ?? [];
  });
  const response = await handleDirectTool(
    {
      tenant_id: TENANT,
      user_id: USER,
      direct_tool: { ...direct, caller: setup.caller ?? "claude-byo" },
    } as Parameters<typeof handleDirectTool>[0],
    context.supabase,
    {
      executeTool: async (input) => {
        executions.push(input.name);
        return setup.answer ?? { success: true };
      },
      notifyApproval: async () => true,
      directSend: directSender(
        () => (setup.killSwitch ? "off" : undefined),
        async (_db, copy) => {
          copies.push(copy);
          return true;
        },
      ),
    },
  );
  return {
    body: await response.json(),
    response,
    calls,
    logged,
    copies,
    executions,
  };
}

function call(name: string) {
  return {
    action: "call",
    name,
    args: { phone: "972500000001", message: "Hi" },
  };
}

const OFF = { setting: { own_claude_requires_approval: false } };
const SENDS = [
  "send_whatsapp_via_gateway",
  "send_whatsapp_to_staff",
  "send_message_to_campaigner",
  "send_whatsapp_list",
];

describe("the own-Claude approval switch", () => {
  for (const name of SENDS) {
    it(`off: ${name} runs at once, logged and not copied`, async () => {
      const { body, logged, copies, executions } = await run(call(name), OFF);

      assertEquals(body.result, { success: true, sent_directly: true });
      assertEquals(executions, [name]);
      assertEquals(
        logged.map((row) => [row.action_type, row.tenant_id, row.requested_by]),
        [["agent_direct_send", TENANT, USER]],
      );
      assertEquals(copies, []);
    });
  }

  for (const [when, setup] of Object.entries<Setup>({
    "is on": { setting: { own_claude_requires_approval: true } },
    "has no row": { setting: null },
    "can't be read": {},
    "is off, past the hourly limit": { ...OFF, sentThisHour: 30 },
    "is off, with direct sends disabled": { ...OFF, killSwitch: true },
  })) {
    it(`queues a send when the switch ${when}`, async () => {
      const { body, executions } = await run(call(SENDS[0]), setup);

      assertEquals(body.result.approval_id, "row");
      assertEquals(executions, []);
    });
  }

  it("off: says that a send past the hourly limit was not sent, and until when it waits", async () => {
    const past = await run(call(SENDS[0]), { ...OFF, sentThisHour: 30 });
    const { result } = past.body;

    assertEquals(result.queued_because, "hourly_limit");
    assertEquals(result.message.startsWith("NOT sent:"), true);
    assertEquals(result.expires_at, past.logged[0].expires_at);
  });

  it("gives no such reason for a send that waits because of the switch", async () => {
    const { body } = await run(call(SENDS[0]), { setting: null });

    assertEquals(body.result.pending_approval, true);
    assertEquals("queued_because" in body.result, false);
  });

  for (const name of ["send_message", "delete_task", "update_agent"]) {
    it(`off: ${name} still waits for approval`, async () => {
      const { body, executions } = await run(call(name), OFF);

      assertEquals(body.result.approval_id, "row");
      assertEquals(executions, []);
    });
  }

  it("off: marks only the sends as not needing approval", async () => {
    const { body } = await run({ action: "list" }, OFF);
    const needs = new Map(
      body.tools.map((t: { name: string; requires_approval: boolean }) => [
        t.name,
        t.requires_approval,
      ]),
    );

    assertEquals(
      SENDS.map((name) => needs.get(name)),
      [false, false, false, false],
    );
    assertEquals(needs.get("send_message"), true);
  });

  it("off: does not report a send when the name fits several people", async () => {
    const answer = { ambiguous: true, matches: ["א", "ב"], message: "מי?" };
    const { body } = await run(call(SENDS[2]), { ...OFF, answer });

    assertEquals(body.result, answer);
  });

  it("off: gives a member who is not a manager no send", async () => {
    const { response, executions } = await run(call(SENDS[0]), {
      ...OFF,
      role: "campaigner",
    });

    assertEquals(response.status, 403);
    assertEquals(executions, []);
  });

  it("reads the caller's own org and does not change other callers", async () => {
    const own = await run(call(SENDS[0]), OFF);
    const other = await run(call(SENDS[0]), { ...OFF, caller: "cursor" });
    const reads = own.calls
      .map((c) => new URL(c.url))
      .filter((u) => u.pathname.endsWith("/tenant_agent_approval_settings"));

    assertEquals(
      reads.map((u) => u.searchParams.get("tenant_id")),
      [`eq.${TENANT}`],
    );
    assertEquals(other.body.result.approval_id, "row");
    assertEquals(other.executions, []);
  });
});
